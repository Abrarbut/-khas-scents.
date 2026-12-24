import { eq, sql } from 'drizzle-orm';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { db } from '../src/database/client.js';
import {
  inventoryItems,
  inventoryTransactions,
  notifications,
} from '../src/database/schema/index.js';
import { applyMovements } from '../src/modules/inventory/ledger.service.js';
import { InsufficientStockError } from '../src/lib/errors.js';
import { resetDatabase } from './helpers/db.js';
import { createUser } from './helpers/users.js';

const app = createApp();
type User = Awaited<ReturnType<typeof createUser>>;
let admin: User;
let production: User;

const createItem = async (body: object = {}) => {
  const res = await request(app)
    .post('/api/v1/admin/inventory-items')
    .set(admin.auth)
    .send({
      sku: 'OIL-OUD',
      name: 'Oud oil',
      materialType: 'fragrance_oil',
      unit: 'ml',
      minStockThreshold: '100',
      ...body,
    });
  expect(res.status).toBe(201);
  return res.body.data as { id: string; version: number };
};

const purchase = (itemId: string, quantity: string, unit: string, unitCost: string) =>
  request(app)
    .post('/api/v1/admin/purchases')
    .set(admin.auth)
    .send({
      purchaseDate: '2026-12-20',
      reference: 'INV-1',
      items: [{ itemId, quantity, unit, unitCost }],
    });

const getItem = async (id: string) =>
  (await db().select().from(inventoryItems).where(eq(inventoryItems.id, id)))[0]!;

beforeEach(async () => {
  await resetDatabase();
  admin = await createUser(['admin']);
  production = await createUser(['production_staff']);
});

describe('inventory items', () => {
  it('creates items at zero stock and ignores stock fields in updates', async () => {
    const item = await createItem({ physicalQty: '5000' });
    expect(item).toMatchObject({
      physicalQty: '0.0000',
      availableQty: '0.0000',
      isLowStock: true,
      sku: 'OIL-OUD',
    });
    const res = await request(app)
      .patch(`/api/v1/admin/inventory-items/${item.id}`)
      .set(admin.auth)
      .send({ name: 'Oud oil (Cambodi)', physicalQty: '999', version: item.version });
    expect(res.status).toBe(200);
    expect(res.body.data.physicalQty).toBe('0.0000');
    const stale = await request(app)
      .patch(`/api/v1/admin/inventory-items/${item.id}`)
      .set(admin.auth)
      .send({ name: 'Again', version: item.version });
    expect(stale.status).toBe(409);
  });

  it('rejects duplicate SKUs', async () => {
    await createItem();
    const dup = await request(app)
      .post('/api/v1/admin/inventory-items')
      .set(admin.auth)
      .send({ sku: 'oil-oud', name: 'Other', materialType: 'fragrance_oil', unit: 'ml' });
    expect(dup.status).toBe(409);
  });

  it('hides costs from production staff and blocks their writes', async () => {
    const item = await createItem();
    await purchase(item.id, '1', 'l', '20000');
    const asStaff = await request(app)
      .get(`/api/v1/admin/inventory-items/${item.id}`)
      .set(production.auth);
    expect(asStaff.status).toBe(200);
    expect(asStaff.body.data).not.toHaveProperty('avgUnitCost');
    const asAdmin = await request(app)
      .get(`/api/v1/admin/inventory-items/${item.id}`)
      .set(admin.auth);
    expect(asAdmin.body.data.avgUnitCost).toBe('20.0000');
    const ledger = await request(app)
      .get('/api/v1/admin/inventory/transactions')
      .set(production.auth);
    expect(ledger.body.data[0]).not.toHaveProperty('unitCost');
    expect((await request(app).get('/api/v1/admin/purchases').set(production.auth)).status).toBe(
      403,
    );
    const write = await request(app)
      .post('/api/v1/admin/inventory/adjustments')
      .set(production.auth)
      .send({ itemId: item.id, quantityChange: '10', reason: 'Found extra stock' });
    expect(write.status).toBe(403);
  });

  it('filters low stock items', async () => {
    const low = await createItem();
    const ok = await createItem({
      sku: 'ALC-01',
      name: 'Perfumer alcohol',
      materialType: 'alcohol',
      minStockThreshold: '10',
    });
    await purchase(ok.id, '1', 'l', '800');
    const res = await request(app)
      .get('/api/v1/admin/inventory-items?lowStock=true')
      .set(admin.auth);
    expect(res.body.data.map((i: { id: string }) => i.id)).toEqual([low.id]);
  });
});

describe('purchases', () => {
  it('converts units, adds stock through the ledger and keeps a weighted average cost', async () => {
    const item = await createItem();
    // 1 litre at Rs 20,000/l → 1000 ml at Rs 20/ml.
    expect((await purchase(item.id, '1', 'l', '20000')).status).toBe(201);
    // 500 ml at Rs 26/ml → (20,000 + 13,000) / 1500 = 22.0000.
    expect((await purchase(item.id, '500', 'ml', '26')).status).toBe(201);
    const row = await getItem(item.id);
    expect(row.physicalQty).toBe('1500.0000');
    expect(row.avgUnitCost).toBe('22.0000');

    const ledger = await request(app)
      .get(`/api/v1/admin/inventory/transactions?itemId=${item.id}`)
      .set(admin.auth);
    expect(ledger.body.meta.total).toBe(2);
    expect(ledger.body.data[0]).toMatchObject({
      type: 'purchase',
      qtyBefore: '1000.0000',
      qtyChange: '500.0000',
      qtyAfter: '1500.0000',
    });

    const list = await request(app).get('/api/v1/admin/purchases').set(admin.auth);
    expect(list.body.data[0].totalCost).toBe('13000.00');
  });

  it('refuses mass ↔ volume conversion', async () => {
    const item = await createItem();
    const res = await purchase(item.id, '1', 'kg', '1000');
    expect(res.status).toBe(400);
    expect((await getItem(item.id)).physicalQty).toBe('0.0000');
  });
});

describe('adjustments and the ledger', () => {
  it('records adjustments with reasons and never goes negative', async () => {
    const item = await createItem();
    await purchase(item.id, '100', 'ml', '20');
    const waste = await request(app)
      .post('/api/v1/admin/inventory/adjustments')
      .set(admin.auth)
      .send({
        itemId: item.id,
        type: 'wastage',
        quantityChange: '-12.5',
        reason: 'Spilled during decanting',
      });
    expect(waste.status).toBe(201);
    expect(waste.body.data.physicalQty).toBe('87.5000');

    const tooMuch = await request(app)
      .post('/api/v1/admin/inventory/adjustments')
      .set(admin.auth)
      .send({ itemId: item.id, quantityChange: '-100', reason: 'Recount after audit' });
    expect(tooMuch.status).toBe(422);
    expect(tooMuch.body.error.code).toBe('INSUFFICIENT_STOCK');
    expect(tooMuch.body.error.details[0]).toMatchObject({
      itemName: 'Oud oil',
      required: '100.0000',
      available: '87.5000',
    });
    expect((await getItem(item.id)).physicalQty).toBe('87.5000');
  });

  it('alerts the admin once when available stock crosses the threshold', async () => {
    const item = await createItem({ minStockThreshold: '50' });
    await purchase(item.id, '100', 'ml', '20');
    const adjust = (quantityChange: string) =>
      request(app)
        .post('/api/v1/admin/inventory/adjustments')
        .set(admin.auth)
        .send({ itemId: item.id, quantityChange, reason: 'Recount after audit' });
    await adjust('-40'); // 60 left: above 50
    expect(await db().select().from(notifications)).toHaveLength(0);
    await adjust('-15'); // 45 left: crosses
    await adjust('-5'); // 40 left: already low, no repeat
    const alerts = await db()
      .select()
      .from(notifications)
      .where(eq(notifications.template, 'low_stock'));
    expect(alerts).toHaveLength(1);
    expect(alerts[0]!.payload).toMatchObject({
      items: [{ name: 'Oud oil', available: '45.0000', threshold: '50.0000' }],
      inventoryUrl: expect.stringContaining('/admin/inventory?lowStock=true'),
    });
  });

  it('keeps the ledger immutable', async () => {
    const item = await createItem();
    await purchase(item.id, '100', 'ml', '20');
    await expect(
      db().execute(sql`update inventory_transactions set qty_change = 1`),
    ).rejects.toThrow();
    await expect(db().execute(sql`delete from inventory_transactions`)).rejects.toThrow();
  });

  it('applies multi-item movements atomically and reports every shortfall', async () => {
    const a = await createItem();
    const b = await createItem({
      sku: 'BTL-50',
      name: '50ml bottle',
      materialType: 'bottle',
      unit: 'unit',
    });
    await purchase(a.id, '100', 'ml', '20');
    await expect(
      db().transaction((tx) =>
        applyMovements(tx, [
          { itemId: a.id, type: 'reservation', reservedChange: '60' },
          { itemId: b.id, type: 'reservation', reservedChange: '2' },
          { itemId: a.id, type: 'reservation', reservedChange: '60' },
        ]),
      ),
    ).rejects.toSatisfy((e: unknown) => {
      const err = e as InsufficientStockError;
      return err instanceof InsufficientStockError && err.shortfalls.length === 2;
    });
    const row = await getItem(a.id);
    expect(row.reservedQty).toBe('0.0000');
    expect(
      await db()
        .select()
        .from(inventoryTransactions)
        .where(eq(inventoryTransactions.type, 'reservation')),
    ).toHaveLength(0);
  });

  it('skips movements whose idempotency key was already applied', async () => {
    const a = await createItem();
    await purchase(a.id, '100', 'ml', '20');
    const move = {
      itemId: a.id,
      type: 'reservation' as const,
      reservedChange: '10',
      idempotencyKey: 'order:x:reserve:a',
    };
    await db().transaction((tx) => applyMovements(tx, [move]));
    const second = await db().transaction((tx) => applyMovements(tx, [move]));
    expect(second).toEqual({ applied: 0, skipped: 1 });
    expect((await getItem(a.id)).reservedQty).toBe('10.0000');
  });

  it('never oversells under concurrency (spec test C)', async () => {
    const a = await createItem();
    await purchase(a.id, '100', 'ml', '20');
    // Ten concurrent reservations of 15 ml against 100 ml: at most 6 can win.
    const results = await Promise.allSettled(
      Array.from({ length: 10 }, () =>
        db().transaction((tx) =>
          applyMovements(tx, [{ itemId: a.id, type: 'reservation', reservedChange: '15' }]),
        ),
      ),
    );
    const wins = results.filter((r) => r.status === 'fulfilled').length;
    expect(wins).toBe(6);
    const row = await getItem(a.id);
    expect(row.reservedQty).toBe('90.0000');
    expect(row.physicalQty).toBe('100.0000');
  });
});
