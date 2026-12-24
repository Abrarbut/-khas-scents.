import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { db } from '../src/database/client.js';
import {
  inventoryItems,
  inventoryTransactions,
  orderReservations,
  perfumes,
} from '../src/database/schema/index.js';
import { resetDatabase } from './helpers/db.js';
import { makePerfume } from './helpers/fixtures.js';
import { makeItem } from './helpers/inventory.js';
import { createUser } from './helpers/users.js';

const app = createApp();
type User = Awaited<ReturnType<typeof createUser>>;
let admin: User;
let customer: User;
let perfumeId: string;
let v50: string;
let oil: { id: string };
let alcohol: { id: string };
let bottle: { id: string };
let formulaV1: { id: string };

const address = {
  recipientName: 'Ayesha Khan',
  phone: '0300-1234567',
  line1: 'House 12',
  city: 'Lahore',
};

/** Illustrative test formula: 20 ml oil + 80 ml alcohol per 100 ml. Not a real product formula. */
const formulaBody = (oilMl = '20') => ({
  name: 'Test version',
  mode: 'per_bottle',
  referenceOutputQty: '100',
  ingredients: [
    { itemId: oil.id, quantity: oilMl, unit: 'ml' },
    { itemId: alcohol.id, quantity: '80', unit: 'ml' },
  ],
});

async function placeOrder(quantity: number, who: User = customer) {
  await request(app).post('/api/v1/cart/items').set(who.auth).send({ variantId: v50, quantity });
  const res = await request(app)
    .post('/api/v1/orders')
    .set(who.auth)
    .set('Idempotency-Key', `t-${randomUUID()}`)
    .send({ paymentMethod: 'bank_transfer', address });
  expect(res.status).toBe(201);
  return res.body.data as { id: string; orderNumber: string };
}

const move = (orderId: string, to: string, extra: object = {}, who: User = admin) =>
  request(app)
    .post(`/api/v1/admin/orders/${orderId}/transition`)
    .set(who.auth)
    .send({ to, ...extra });

const stock = async (id: string) => {
  const [i] = await db().select().from(inventoryItems).where(eq(inventoryItems.id, id));
  return { physical: i!.physicalQty, reserved: i!.reservedQty };
};

beforeEach(async () => {
  await resetDatabase();
  admin = await createUser(['admin']);
  customer = await createUser();
  const p = await makePerfume({ name: 'Oud Noir' }, [
    { volumeMl: '50', label: 'Medium', price: '1500', maxOrderQty: 20 },
  ]);
  perfumeId = p.perfume.id;
  v50 = p.variants[0]!.id;
  oil = await makeItem('Oud oil', 'ml', '105');
  alcohol = await makeItem('Perfumer alcohol', 'ml', '10000', { materialType: 'alcohol' });
  bottle = await makeItem('50ml bottle', 'unit', '40', { materialType: 'bottle' });
  formulaV1 = (
    await request(app)
      .post(`/api/v1/admin/perfumes/${perfumeId}/formulas`)
      .set(admin.auth)
      .send(formulaBody())
  ).body.data;
  await request(app).post(`/api/v1/admin/formulas/${formulaV1.id}/activate`).set(admin.auth);
  await request(app)
    .put(`/api/v1/admin/variants/${v50}/packaging`)
    .set(admin.auth)
    .send({ items: [{ itemId: bottle.id, quantityPerUnit: '1' }] });
});

describe('order confirmation reserves materials (spec A, B, C)', () => {
  it('A: reserves liquid and packaging without touching physical stock', async () => {
    const order = await placeOrder(2);
    const res = await move(order.id, 'confirmed');
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('confirmed');
    expect(await stock(oil.id)).toEqual({ physical: '105.0000', reserved: '20.0000' });
    expect(await stock(alcohol.id)).toEqual({ physical: '10000.0000', reserved: '80.0000' });
    expect(await stock(bottle.id)).toEqual({ physical: '40.0000', reserved: '2.0000' });
    expect(res.body.data.reservations).toHaveLength(3);
    expect(
      res.body.data.reservations.every((r: { formulaId: string }) => r.formulaId === formulaV1.id),
    ).toBe(true);
  });

  it('B: refuses to confirm when stock is short and reserves nothing', async () => {
    const order = await placeOrder(11); // 110 ml oil > 105 ml
    const res = await move(order.id, 'confirmed');
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('INSUFFICIENT_STOCK');
    expect(res.body.error.details).toEqual([
      expect.objectContaining({ itemName: 'Oud oil', required: '110.0000', available: '105.0000' }),
    ]);
    expect(await stock(oil.id)).toEqual({ physical: '105.0000', reserved: '0.0000' });
    expect(await stock(bottle.id)).toEqual({ physical: '40.0000', reserved: '0.0000' });
    const detail = await request(app).get(`/api/v1/admin/orders/${order.id}`).set(admin.auth);
    expect(detail.body.data.status).toBe('pending');
  });

  it('C: concurrent confirmations never oversell', async () => {
    const a = await placeOrder(6);
    const b = await placeOrder(6, await createUser());
    const results = await Promise.all([move(a.id, 'confirmed'), move(b.id, 'confirmed')]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 422]);
    expect(await stock(oil.id)).toEqual({ physical: '105.0000', reserved: '60.0000' });
  });

  it('requires an active formula', async () => {
    const order = await placeOrder(1);
    await request(app)
      .post(`/api/v1/admin/perfumes/${perfumeId}/formulas`)
      .set(admin.auth)
      .send(formulaBody());
    // Archive is blocked for active formulas, so create a second perfume without one instead.
    const other = await makePerfume({ name: 'No Formula' }, [
      { volumeMl: '30', label: 'Regular', price: '900' },
    ]);
    await request(app)
      .post('/api/v1/cart/items')
      .set(customer.auth)
      .send({ variantId: other.variants[0]!.id, quantity: 1 });
    const second = await request(app)
      .post('/api/v1/orders')
      .set(customer.auth)
      .set('Idempotency-Key', `t-${randomUUID()}`)
      .send({ paymentMethod: 'bank_transfer', address });
    const res = await move(second.body.data.id, 'confirmed');
    expect(res.status).toBe(409);
    expect(res.body.error.details.reason).toBe('NO_ACTIVE_FORMULA');
    expect((await move(order.id, 'confirmed')).status).toBe(200);
  });
});

describe('cancellation (spec D)', () => {
  it('D: releases reservations and gives stock back', async () => {
    const order = await placeOrder(3);
    await move(order.id, 'confirmed');
    expect((await stock(oil.id)).reserved).toBe('30.0000');
    expect((await move(order.id, 'cancelled')).status).toBe(400); // reason required
    const res = await move(order.id, 'cancelled', { note: 'Customer requested' });
    expect(res.status).toBe(200);
    expect(await stock(oil.id)).toEqual({ physical: '105.0000', reserved: '0.0000' });
    const rows = await db()
      .select()
      .from(orderReservations)
      .where(eq(orderReservations.orderId, order.id));
    expect(rows.every((r) => r.status === 'released')).toBe(true);
    expect((await move(order.id, 'confirmed')).status).toBe(409);
  });
});

describe('production (spec E, F, G)', () => {
  it('E: uses the formula version pinned at confirmation', async () => {
    const order = await placeOrder(2);
    await move(order.id, 'confirmed');
    const v2 = (
      await request(app)
        .post(`/api/v1/admin/perfumes/${perfumeId}/formulas`)
        .set(admin.auth)
        .send(formulaBody('30'))
    ).body.data;
    await request(app).post(`/api/v1/admin/formulas/${v2.id}/activate`).set(admin.auth);
    await move(order.id, 'in_production');
    const batches = await request(app)
      .get(`/api/v1/admin/production-batches?orderId=${order.id}`)
      .set(admin.auth);
    const batch = await request(app)
      .get(`/api/v1/admin/production-batches/${batches.body.data[0].id}`)
      .set(admin.auth);
    expect(batch.body.data.formulaSnapshot.versionNumber).toBe(1);
    expect(
      batch.body.data.materials.find((m: { itemName: string }) => m.itemName === 'Oud oil')
        .issuedQty,
    ).toBe('20.0000');
  });

  it('F: starting production issues materials exactly once', async () => {
    const order = await placeOrder(2);
    await move(order.id, 'confirmed');
    const res = await move(order.id, 'in_production');
    expect(res.status).toBe(200);
    expect(res.body.data.batches).toHaveLength(1);
    expect(await stock(oil.id)).toEqual({ physical: '85.0000', reserved: '0.0000' });
    expect(await stock(bottle.id)).toEqual({ physical: '38.0000', reserved: '0.0000' });
    expect((await move(order.id, 'in_production')).status).toBe(409);
    expect(await stock(oil.id)).toEqual({ physical: '85.0000', reserved: '0.0000' });
    const issues = await db()
      .select()
      .from(inventoryTransactions)
      .where(eq(inventoryTransactions.type, 'production_issue'));
    expect(issues).toHaveLength(3);
  });

  it('G: reconciles actual usage, records QC and completes the order', async () => {
    const order = await placeOrder(2);
    await move(order.id, 'confirmed');
    const started = (await move(order.id, 'in_production')).body.data;
    const batchId = started.batches[0].id;

    expect((await move(order.id, 'quality_check')).status).toBe(409);

    const finish = await request(app)
      .post(`/api/v1/admin/production-batches/${batchId}/finish`)
      .set(admin.auth)
      .send({
        actuals: [
          { itemId: oil.id, actualQty: '18.5' }, // 1.5 ml returned
          { itemId: alcohol.id, actualQty: '82' }, // 2 ml extra issued
        ],
        wastage: [{ itemId: alcohol.id, quantity: '2', reason: 'Spill' }],
      });
    expect(finish.status).toBe(200);
    expect(finish.body.data.status).toBe('quality_check');
    expect((await stock(oil.id)).physical).toBe('86.5000');
    expect((await stock(alcohol.id)).physical).toBe('9918.0000');
    expect((await stock(bottle.id)).physical).toBe('38.0000');

    expect((await move(order.id, 'quality_check')).status).toBe(200);
    expect((await move(order.id, 'packaging')).status).toBe(409);

    const fail = await request(app)
      .post(`/api/v1/admin/production-batches/${batchId}/quality-check`)
      .set(admin.auth)
      .send({ result: 'fail', notes: 'Slightly cloudy' });
    expect(fail.body.data.status).toBe('in_production');
    await request(app)
      .post(`/api/v1/admin/production-batches/${batchId}/finish`)
      .set(admin.auth)
      .send({});
    const pass = await request(app)
      .post(`/api/v1/admin/production-batches/${batchId}/quality-check`)
      .set(admin.auth)
      .send({ result: 'pass' });
    expect(pass.body.data.status).toBe('completed');

    const detail = await request(app)
      .get(`/api/v1/admin/production-batches/${batchId}`)
      .set(admin.auth);
    expect(detail.body.data.qualityChecks.map((q: { result: string }) => q.result)).toEqual([
      'fail',
      'pass',
    ]);
    expect(detail.body.data.wastage).toHaveLength(1);
    // 18.5 ml × 1 + 82 ml × 1 + 2 bottles × 1 (test unit costs of Rs 1).
    expect(detail.body.data.materialCost).toBe('102.50');

    expect((await move(order.id, 'packaging')).status).toBe(200);
    expect((await move(order.id, 'ready_for_dispatch')).status).toBe(200);
    expect((await move(order.id, 'shipped')).status).toBe(400);
    expect(
      (await move(order.id, 'shipped', { courierName: 'TCS', trackingNumber: 'TCS123456' })).status,
    ).toBe(200);
    const done = await move(order.id, 'delivered');
    expect(done.body.data.status).toBe('delivered');

    const mine = await request(app).get(`/api/v1/orders/${order.id}`).set(customer.auth);
    expect(mine.body.data.trackingNumber).toBe('TCS123456');
    expect(mine.body.data.timeline.map((t: { status: string }) => t.status)).toEqual([
      'pending',
      'confirmed',
      'in_production',
      'quality_check',
      'packaging',
      'ready_for_dispatch',
      'shipped',
      'delivered',
    ]);
    expect(mine.body.data).not.toHaveProperty('reservations');
    expect(mine.body.data).not.toHaveProperty('adminNotes');
  });
});

describe('cancellation after production started', () => {
  it('closes the cancelled batch, returning reusable materials and recording the rest as wastage', async () => {
    const order = await placeOrder(2);
    await move(order.id, 'confirmed');
    const started = (await move(order.id, 'in_production')).body.data;
    const batchId = started.batches[0].id;
    expect((await stock(oil.id)).physical).toBe('85.0000');

    expect(
      (await move(order.id, 'cancelled', { note: 'Customer cancelled by phone' })).status,
    ).toBe(200);
    const close = (body: object) =>
      request(app)
        .post(`/api/v1/admin/production-batches/${batchId}/close-cancelled`)
        .set(admin.auth)
        .send(body);

    expect((await close({ returns: [{ itemId: oil.id, quantity: '25' }] })).status).toBe(400);
    const res = await close({
      returns: [
        { itemId: oil.id, quantity: '15' },
        { itemId: bottle.id, quantity: '2' },
      ],
    });
    expect(res.status).toBe(200);
    expect((await stock(oil.id)).physical).toBe('100.0000');
    expect((await stock(bottle.id)).physical).toBe('40.0000');
    expect((await stock(alcohol.id)).physical).toBe('9920.0000');

    const detail = await request(app)
      .get(`/api/v1/admin/production-batches/${batchId}`)
      .set(admin.auth);
    const wasted = Object.fromEntries(
      detail.body.data.wastage.map((w: { itemId: string; quantity: string }) => [
        w.itemId,
        w.quantity,
      ]),
    );
    expect(wasted).toEqual({ [oil.id]: '5.0000', [alcohol.id]: '80.0000' });
    expect((await close({ returns: [] })).status).toBe(409);
  });
});

describe('admin order management (spec H)', () => {
  it('H: rejects invalid transitions', async () => {
    const order = await placeOrder(1);
    const res = await move(order.id, 'shipped', { courierName: 'TCS', trackingNumber: 'X1234' });
    expect(res.status).toBe(409);
    expect(res.body.error.details.reason).toBe('INVALID_TRANSITION');
  });

  it('lists and searches orders', async () => {
    const order = await placeOrder(1);
    const res = await request(app)
      .get('/api/v1/admin/orders?q=ayesha&status=pending')
      .set(admin.auth);
    expect(res.body.data).toEqual([
      expect.objectContaining({ id: order.id, itemCount: 1, customerName: 'Ayesha Khan' }),
    ]);
    expect(
      (await request(app).get('/api/v1/admin/orders?status=shipped').set(admin.auth)).body.meta
        .total,
    ).toBe(0);
  });

  it('ranks best sellers by delivered units', async () => {
    const order = await placeOrder(3);
    for (const to of ['confirmed', 'in_production']) await move(order.id, to);
    const batches = (await request(app).get(`/api/v1/admin/orders/${order.id}`).set(admin.auth))
      .body.data.batches;
    for (const b of batches) {
      await request(app)
        .post(`/api/v1/admin/production-batches/${b.id}/finish`)
        .set(admin.auth)
        .send({});
      await request(app)
        .post(`/api/v1/admin/production-batches/${b.id}/quality-check`)
        .set(admin.auth)
        .send({ result: 'pass' });
    }
    for (const to of ['quality_check', 'packaging', 'ready_for_dispatch'])
      expect((await move(order.id, to)).status).toBe(200);
    await move(order.id, 'shipped', { courierName: 'TCS', trackingNumber: 'TRK1' });
    expect((await move(order.id, 'delivered')).status).toBe(200);
    const [row] = await db()
      .select({ score: perfumes.popularityScore })
      .from(perfumes)
      .where(eq(perfumes.id, perfumeId));
    expect(row!.score).toBe(3);
  });

  it('exports filtered orders as CSV, with costs only for finance roles', async () => {
    const order = await placeOrder(2);
    const res = await request(app)
      .get('/api/v1/admin/orders/export.csv?status=pending')
      .set(admin.auth);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/csv/);
    expect(res.headers['content-disposition']).toMatch(/attachment; filename="orders-/);
    const [header, ...rows] = res.text
      .replace(/^\uFEFF/, '')
      .trim()
      .split('\r\n');
    expect(header).toContain('Material cost');
    expect(rows).toHaveLength(1);
    expect(rows[0]).toContain(order.orderNumber);
    expect(rows[0]).toContain('x2');

    const staff = await createUser(['order_staff']);
    const limited = await request(app).get('/api/v1/admin/orders/export.csv').set(staff.auth);
    expect(limited.status).toBe(200);
    expect(limited.text).not.toContain('Material cost');
    expect(
      (await request(app).get('/api/v1/admin/orders/export.csv').set(customer.auth)).status,
    ).toBe(403);
  });

  it('keeps admin notes private and separates payment from status', async () => {
    const order = await placeOrder(1);
    await request(app)
      .patch(`/api/v1/admin/orders/${order.id}`)
      .set(admin.auth)
      .send({ adminNotes: 'VIP customer' });
    const paid = await request(app)
      .post(`/api/v1/admin/orders/${order.id}/payment`)
      .set(admin.auth)
      .send({ status: 'paid', reference: 'TRX1' });
    expect(paid.body.data).toMatchObject({
      paymentStatus: 'paid',
      status: 'pending',
      adminNotes: 'VIP customer',
    });
    const mine = await request(app).get(`/api/v1/orders/${order.id}`).set(customer.auth);
    expect(mine.body.data.paymentStatus).toBe('paid');
    expect(JSON.stringify(mine.body.data)).not.toContain('VIP');
    expect(mine.body.data.timeline).toHaveLength(1);
  });

  it('enforces role permissions', async () => {
    const order = await placeOrder(1);
    const staff = await createUser(['order_staff']);
    const production = await createUser(['production_staff']);
    expect((await move(order.id, 'confirmed', {}, staff)).status).toBe(200);
    expect(
      (
        await request(app)
          .post(`/api/v1/admin/orders/${order.id}/payment`)
          .set(staff.auth)
          .send({ status: 'paid' })
      ).status,
    ).toBe(403);
    expect((await move(order.id, 'in_production', {}, production)).status).toBe(403);
    expect((await request(app).get('/api/v1/admin/orders').set(customer.auth)).status).toBe(403);
  });
});
