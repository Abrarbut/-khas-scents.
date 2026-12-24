import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { resetDatabase } from './helpers/db.js';
import { makePerfume } from './helpers/fixtures.js';
import { makeItem } from './helpers/inventory.js';
import { createUser } from './helpers/users.js';

const app = createApp();
let admin: Awaited<ReturnType<typeof createUser>>;

const address = {
  recipientName: 'Test Buyer',
  phone: '03001234567',
  line1: 'House 1',
  city: 'Lahore',
};

async function order(variantId: string, quantity: number) {
  const c = await createUser();
  await request(app).post('/api/v1/cart/items').set(c.auth).send({ variantId, quantity });
  const res = await request(app)
    .post('/api/v1/orders')
    .set(c.auth)
    .set('Idempotency-Key', `t-${randomUUID()}`)
    .send({ paymentMethod: 'cod', address });
  return { order: res.body.data as { id: string }, customer: c };
}

beforeEach(async () => {
  await resetDatabase();
  admin = await createUser(['admin']);
});

describe('dashboard summary', () => {
  it('summarises sales, top perfumes, low stock and production', async () => {
    const a = await makePerfume({ name: 'Amber Night' }, [
      { volumeMl: '50', label: 'Medium', price: '2000' },
    ]);
    const b = await makePerfume({ name: 'Rose Mist' }, [
      { volumeMl: '30', label: 'Regular', price: '1000' },
    ]);
    await order(a.variants[0]!.id, 3);
    await order(b.variants[0]!.id, 1);
    const cancelled = await order(b.variants[0]!.id, 2);
    await request(app)
      .post(`/api/v1/orders/${cancelled.order.id}/cancel`)
      .set(cancelled.customer.auth)
      .send({});
    await request(app)
      .post('/api/v1/admin/inventory-items')
      .set(admin.auth)
      .send({
        sku: 'OIL-ROSE',
        name: 'Rose oil',
        materialType: 'fragrance_oil',
        unit: 'ml',
        minStockThreshold: '50',
      });
    await makeItem('Alcohol', 'ml', '5000', { materialType: 'alcohol' });

    const res = await request(app).get('/api/v1/admin/analytics/summary').set(admin.auth);
    expect(res.status).toBe(200);
    const s = res.body.data;
    expect(s.orders).toMatchObject({ count: 2, cancelled: 1, pendingAction: 2 });
    expect(s.finance).toMatchObject({
      revenue: '7000.00',
      averageOrderValue: '3500.00',
      paidRevenue: '0.00',
    });
    expect(s.topPerfumes[0]).toMatchObject({ name: 'Amber Night', units: 3 });
    expect(s.daily).toHaveLength(1);
    expect(s.lowStock.map((i: { name: string }) => i.name)).toEqual(['Rose oil']);
    expect(s.production).toEqual({ inProduction: 0, awaitingQc: 0, completedInPeriod: 0 });
  });

  it('hides money from staff without finance access', async () => {
    const staff = await createUser(['order_staff']);
    const res = await request(app).get('/api/v1/admin/analytics/summary').set(staff.auth);
    expect(res.status).toBe(200);
    expect(res.body.data.finance).toBeNull();
    expect(JSON.stringify(res.body.data.daily)).not.toContain('revenue');
  });

  it('validates the period', async () => {
    const res = await request(app)
      .get('/api/v1/admin/analytics/summary?from=2026-12-10&to=2026-12-01')
      .set(admin.auth);
    expect(res.status).toBe(400);
  });
});
