import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { resetDatabase } from './helpers/db.js';
import { makePerfume } from './helpers/fixtures.js';
import { createUser } from './helpers/users.js';

const app = createApp();
let admin: Awaited<ReturnType<typeof createUser>>;

const coupon = {
  code: 'eid25',
  type: 'percentage',
  value: '25',
  maxDiscount: '500',
  usageLimit: 10,
};

beforeEach(async () => {
  await resetDatabase();
  admin = await createUser(['admin']);
});

describe('coupons admin', () => {
  it('creates coupons with upper-cased unique codes', async () => {
    const res = await request(app).post('/api/v1/admin/coupons').set(admin.auth).send(coupon);
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ code: 'EID25', value: '25.00', usedCount: 0 });
    expect(
      (await request(app).post('/api/v1/admin/coupons').set(admin.auth).send(coupon)).status,
    ).toBe(409);
    expect(
      (
        await request(app)
          .post('/api/v1/admin/coupons')
          .set(admin.auth)
          .send({ ...coupon, code: 'BIG', value: '150' })
      ).status,
    ).toBe(400);
  });

  it('protects used coupons', async () => {
    const c = (await request(app).post('/api/v1/admin/coupons').set(admin.auth).send(coupon)).body
      .data;
    const customer = await createUser();
    const { variants } = await makePerfume({}, [
      { volumeMl: '30', label: 'Regular', price: '1000' },
    ]);
    await request(app)
      .post('/api/v1/cart/items')
      .set(customer.auth)
      .send({ variantId: variants[0]!.id, quantity: 1 });
    const order = await request(app)
      .post('/api/v1/orders')
      .set(customer.auth)
      .set('Idempotency-Key', `t-${randomUUID()}`)
      .send({
        paymentMethod: 'cod',
        couponCode: 'EID25',
        address: { recipientName: 'Test', phone: '03001234567', line1: 'House 1', city: 'Lahore' },
      });
    expect(order.body.data.discountTotal).toBe('250.00');

    expect(
      (await request(app).delete(`/api/v1/admin/coupons/${c.id}`).set(admin.auth)).status,
    ).toBe(409);
    expect(
      (
        await request(app)
          .put(`/api/v1/admin/coupons/${c.id}`)
          .set(admin.auth)
          .send({ ...coupon, code: 'NEW' })
      ).status,
    ).toBe(409);
    const off = await request(app)
      .put(`/api/v1/admin/coupons/${c.id}`)
      .set(admin.auth)
      .send({ ...coupon, isActive: false });
    expect(off.body.data.isActive).toBe(false);

    // Cancelling gives the use back, but the code stays in order history.
    await request(app)
      .post(`/api/v1/orders/${order.body.data.id}/cancel`)
      .set(customer.auth)
      .send({});
    const list = await request(app).get('/api/v1/admin/coupons').set(admin.auth);
    expect(list.body.data[0].usedCount).toBe(0);
    expect(
      (await request(app).delete(`/api/v1/admin/coupons/${c.id}`).set(admin.auth)).status,
    ).toBe(409);
    const spare = await request(app)
      .post('/api/v1/admin/coupons')
      .set(admin.auth)
      .send({ ...coupon, code: 'SPARE' });
    expect(
      (await request(app).delete(`/api/v1/admin/coupons/${spare.body.data.id}`).set(admin.auth))
        .status,
    ).toBe(204);
  });

  it('is restricted to marketing permission', async () => {
    const staff = await createUser(['order_staff']);
    expect((await request(app).get('/api/v1/admin/coupons').set(staff.auth)).status).toBe(403);
  });
});

describe('delivery rules admin', () => {
  it('manages one default and one rule per city', async () => {
    const def = await request(app)
      .post('/api/v1/admin/delivery-rules')
      .set(admin.auth)
      .send({ charge: '250', freeAbove: '5000' });
    expect(def.status).toBe(201);
    expect(
      (
        await request(app)
          .post('/api/v1/admin/delivery-rules')
          .set(admin.auth)
          .send({ charge: '300' })
      ).status,
    ).toBe(409);
    await request(app)
      .post('/api/v1/admin/delivery-rules')
      .set(admin.auth)
      .send({ city: 'Lahore', charge: '150' });
    expect(
      (
        await request(app)
          .post('/api/v1/admin/delivery-rules')
          .set(admin.auth)
          .send({ city: 'lahore', charge: '100' })
      ).status,
    ).toBe(409);
    const list = await request(app).get('/api/v1/admin/delivery-rules').set(admin.auth);
    expect(list.body.data.map((r: { city: string | null }) => r.city)).toEqual([null, 'Lahore']);
    const upd = await request(app)
      .put(`/api/v1/admin/delivery-rules/${def.body.data.id}`)
      .set(admin.auth)
      .send({ charge: '200' });
    expect(upd.body.data).toMatchObject({ charge: '200.00', freeAbove: null });
    expect(
      (
        await request(app)
          .delete(`/api/v1/admin/delivery-rules/${def.body.data.id}`)
          .set(admin.auth)
      ).status,
    ).toBe(204);
  });
});
