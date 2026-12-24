import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { db } from '../src/database/client.js';
import {
  coupons,
  deliveryRules,
  orderItems,
  perfumeVariants,
} from '../src/database/schema/index.js';
import { resetDatabase } from './helpers/db.js';
import { makePerfume } from './helpers/fixtures.js';
import { createUser } from './helpers/users.js';

const app = createApp();
type User = Awaited<ReturnType<typeof createUser>>;
let customer: User;
let v30: string;
let v50: string;

const address = {
  recipientName: 'Ayesha Khan',
  phone: '0300-1234567',
  line1: 'House 12, Street 4',
  city: 'Lahore',
};
const key = () => `test-${randomUUID()}`;

const addToCart = (u: User, variantId: string, quantity: number) =>
  request(app).post('/api/v1/cart/items').set(u.auth).send({ variantId, quantity });
const checkout = (u: User, body: object = {}, idem = key()) =>
  request(app)
    .post('/api/v1/orders')
    .set(u.auth)
    .set('Idempotency-Key', idem)
    .send({ paymentMethod: 'cod', address, ...body });

beforeEach(async () => {
  await resetDatabase();
  customer = await createUser();
  const { variants } = await makePerfume({ name: 'Oud Noir' }, [
    { volumeMl: '30', label: 'Regular', price: '1000' },
    { volumeMl: '50', label: 'Medium', price: '1500', discountPrice: '1200', maxOrderQty: 5 },
  ]);
  v30 = variants[0]!.id;
  v50 = variants[1]!.id;
});

describe('server cart', () => {
  it('adds, merges and prices items with current prices', async () => {
    await addToCart(customer, v50, 2);
    const res = await addToCart(customer, v50, 1);
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([
      expect.objectContaining({
        variantId: v50,
        quantity: 3,
        unitPrice: '1200.00',
        lineTotal: '3600.00',
        issue: null,
      }),
    ]);
  });

  it('enforces max order quantity', async () => {
    const res = await addToCart(customer, v50, 6);
    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/maximum/i);
  });

  it('merges a guest cart, clamping and skipping invalid items', async () => {
    await addToCart(customer, v50, 4);
    const res = await request(app)
      .post('/api/v1/cart/merge')
      .set(customer.auth)
      .send({
        items: [
          { variantId: v50, quantity: 4 },
          { variantId: v30, quantity: 1 },
          { variantId: randomUUID(), quantity: 1 },
        ],
      });
    expect(res.status).toBe(200);
    const byVariant = Object.fromEntries(
      res.body.data.map((l: { variantId: string; quantity: number }) => [l.variantId, l.quantity]),
    );
    expect(byVariant).toEqual({ [v50]: 5, [v30]: 1 });
  });

  it('replaces the whole cart', async () => {
    await addToCart(customer, v50, 4);
    const res = await request(app)
      .put('/api/v1/cart')
      .set(customer.auth)
      .send({ items: [{ variantId: v30, quantity: 2 }] });
    expect(
      res.body.data.map((l: { variantId: string; quantity: number }) => [l.variantId, l.quantity]),
    ).toEqual([[v30, 2]]);
    const empty = await request(app).put('/api/v1/cart').set(customer.auth).send({ items: [] });
    expect(empty.body.data).toEqual([]);
  });

  it('flags lines whose size was disabled', async () => {
    await addToCart(customer, v30, 1);
    await db().update(perfumeVariants).set({ isActive: false }).where(eq(perfumeVariants.id, v30));
    const res = await request(app).get('/api/v1/cart').set(customer.auth);
    expect(res.body.data[0].issue).toBe('unavailable');
  });

  it('keeps carts private to their owner', async () => {
    const other = await createUser();
    const added = await addToCart(customer, v30, 1);
    const itemId = added.body.data[0].id;
    expect(
      (
        await request(app)
          .patch(`/api/v1/cart/items/${itemId}`)
          .set(other.auth)
          .send({ quantity: 2 })
      ).status,
    ).toBe(404);
    expect((await request(app).delete(`/api/v1/cart/items/${itemId}`).set(other.auth)).status).toBe(
      404,
    );
  });

  it('requires sign-in', async () => {
    expect((await request(app).get('/api/v1/cart')).status).toBe(401);
  });
});

describe('quote', () => {
  it('applies coupon and city delivery rules', async () => {
    await db()
      .insert(deliveryRules)
      .values([
        { city: null, charge: '300', freeAbove: '10000' },
        { city: 'Lahore', charge: '150' },
      ]);
    await db().insert(coupons).values({ code: 'EID10', type: 'percentage', value: '10' });
    await addToCart(customer, v50, 2); // 2400
    const res = await request(app)
      .post('/api/v1/cart/quote')
      .set(customer.auth)
      .send({ couponCode: 'eid10', city: 'lahore' });
    expect(res.body.data).toMatchObject({
      subtotal: '2400.00',
      discountTotal: '240.00',
      deliveryCharge: '150.00',
      grandTotal: '2310.00',
      couponError: null,
    });
  });

  it('explains invalid coupons', async () => {
    await addToCart(customer, v30, 1);
    const res = await request(app)
      .post('/api/v1/cart/quote')
      .set(customer.auth)
      .send({ couponCode: 'NOPE' });
    expect(res.body.data.couponError).toMatch(/not valid/);
    expect(res.body.data.discountTotal).toBe('0.00');
  });
});

describe('checkout', () => {
  it('places an order with server-calculated totals and immutable snapshots', async () => {
    await db().insert(deliveryRules).values({ city: null, charge: '250' });
    await addToCart(customer, v50, 3);
    const res = await checkout(customer, { grandTotal: '1.00', unitPrice: '1' });
    expect(res.status).toBe(201);
    const order = res.body.data;
    expect(order).toMatchObject({
      status: 'pending',
      paymentStatus: 'unpaid',
      subtotal: '3600.00',
      deliveryCharge: '250.00',
      grandTotal: '3850.00',
      shipping: expect.objectContaining({ phone: '0300-1234567', city: 'Lahore' }),
    });
    expect(order.orderNumber).toMatch(/^KS-\d{6}-[2-9A-Z]{6}$/);
    expect(order.items).toEqual([
      expect.objectContaining({
        perfumeName: 'Oud Noir',
        volumeMl: '50.00',
        unitPrice: '1200.00',
        discountPerUnit: '300.00',
        quantity: 3,
      }),
    ]);
    expect(order.timeline).toEqual([expect.objectContaining({ status: 'pending' })]);
    expect(order).not.toHaveProperty('adminNotes');

    // Cart emptied after checkout.
    expect((await request(app).get('/api/v1/cart').set(customer.auth)).body.data).toEqual([]);

    // Price changes later do not alter the order (spec §5.3); snapshots are immutable.
    await db()
      .update(perfumeVariants)
      .set({ price: '9999', discountPrice: null })
      .where(eq(perfumeVariants.id, v50));
    const again = await request(app).get(`/api/v1/orders/${order.id}`).set(customer.auth);
    expect(again.body.data.grandTotal).toBe('3850.00');
    expect(again.body.data.items[0].unitPrice).toBe('1200.00');
    await expect(
      db().update(orderItems).set({ unitPrice: '1' }).where(eq(orderItems.orderId, order.id)),
    ).rejects.toThrow();
  });

  it('is idempotent: the same key returns the same order (spec §14.4)', async () => {
    await addToCart(customer, v30, 1);
    const idem = key();
    const first = await checkout(customer, {}, idem);
    const second = await checkout(customer, {}, idem);
    expect(first.status).toBe(201);
    expect(second.status).toBe(200);
    expect(second.headers['idempotent-replayed']).toBe('true');
    expect(second.body.data.id).toBe(first.body.data.id);
    const list = await request(app).get('/api/v1/orders').set(customer.auth);
    expect(list.body.meta.total).toBe(1);
  });

  it('handles concurrent retries with the same key safely', async () => {
    await addToCart(customer, v30, 1);
    const idem = key();
    const results = await Promise.all([
      checkout(customer, {}, idem),
      checkout(customer, {}, idem),
      checkout(customer, {}, idem),
    ]);
    const ids = new Set(results.filter((r) => r.status < 300).map((r) => r.body.data.id));
    expect(ids.size).toBe(1);
    expect((await request(app).get('/api/v1/orders').set(customer.auth)).body.meta.total).toBe(1);
  });

  it('requires an idempotency key, a phone number and a non-empty cart', async () => {
    await addToCart(customer, v30, 1);
    const noKey = await request(app)
      .post('/api/v1/orders')
      .set(customer.auth)
      .send({ paymentMethod: 'cod', address });
    expect(noKey.status).toBe(400);
    const noPhone = await checkout(customer, { address: { ...address, phone: '' } });
    expect(noPhone.status).toBe(400);
    const empty = await checkout(await createUser());
    expect(empty.status).toBe(400);
    expect(empty.body.error.message).toMatch(/empty/);
  });

  it('rejects checkout when a cart line is no longer available', async () => {
    await addToCart(customer, v30, 1);
    await db().update(perfumeVariants).set({ isActive: false }).where(eq(perfumeVariants.id, v30));
    const res = await checkout(customer);
    expect(res.status).toBe(409);
    expect(res.body.error.details.reason).toBe('CART_ISSUES');
  });

  it('redeems coupons once and respects usage limits', async () => {
    await db().insert(coupons).values({ code: 'ONCE', type: 'fixed', value: '100', usageLimit: 1 });
    await addToCart(customer, v30, 1);
    const ok = await checkout(customer, { couponCode: 'once' });
    expect(ok.status).toBe(201);
    expect(ok.body.data).toMatchObject({
      discountTotal: '100.00',
      grandTotal: '900.00',
      couponCode: 'ONCE',
    });

    const other = await createUser();
    await addToCart(other, v30, 1);
    const denied = await checkout(other, { couponCode: 'ONCE' });
    expect(denied.status).toBe(400);
    expect(denied.body.error.message).toMatch(/usage limit/);
  });

  it('limits pending cash-on-delivery orders per customer', async () => {
    for (let i = 0; i < 3; i++) {
      await addToCart(customer, v30, 1);
      expect((await checkout(customer)).status).toBe(201);
    }
    await addToCart(customer, v30, 1);
    const res = await checkout(customer);
    expect(res.status).toBe(409);
    expect(res.body.error.details.reason).toBe('COD_LIMIT');
    // Bank transfer is still allowed.
    expect((await checkout(customer, { paymentMethod: 'bank_transfer' })).status).toBe(201);
  });

  it('can use and save addresses', async () => {
    await addToCart(customer, v30, 1);
    await checkout(customer, { saveAddress: true });
    const saved = await request(app).get('/api/v1/me/addresses').set(customer.auth);
    expect(saved.body.data).toHaveLength(1);
    await addToCart(customer, v30, 1);
    const res = await request(app)
      .post('/api/v1/orders')
      .set(customer.auth)
      .set('Idempotency-Key', key())
      .send({ paymentMethod: 'cod', addressId: saved.body.data[0].id });
    expect(res.status).toBe(201);
    const foreign = await createUser();
    await addToCart(foreign, v30, 1);
    const stolen = await request(app)
      .post('/api/v1/orders')
      .set(foreign.auth)
      .set('Idempotency-Key', key())
      .send({ paymentMethod: 'cod', addressId: saved.body.data[0].id });
    expect(stolen.status).toBe(404);
  });
});

describe('customer orders', () => {
  it('lists and hides other customers orders', async () => {
    await addToCart(customer, v30, 2);
    const order = (await checkout(customer)).body.data;
    const list = await request(app).get('/api/v1/orders').set(customer.auth);
    expect(list.body.data[0]).toMatchObject({ id: order.id, itemCount: 2 });
    const other = await createUser();
    expect((await request(app).get(`/api/v1/orders/${order.id}`).set(other.auth)).status).toBe(404);
    expect((await request(app).get('/api/v1/orders').set(other.auth)).body.meta.total).toBe(0);
  });

  it('offers past items at current prices for ordering again', async () => {
    await addToCart(customer, v50, 2);
    await addToCart(customer, v30, 1);
    const order = (await checkout(customer)).body.data;
    await db()
      .update(perfumeVariants)
      .set({ discountPrice: null })
      .where(eq(perfumeVariants.id, v50));
    await db().update(perfumeVariants).set({ isActive: false }).where(eq(perfumeVariants.id, v30));
    const res = await request(app).get(`/api/v1/orders/${order.id}/reorder`).set(customer.auth);
    const byVariant = Object.fromEntries(
      res.body.data.map((l: { variantId: string }) => [l.variantId, l]),
    );
    expect(byVariant[v50]).toMatchObject({
      unitPrice: '1500.00',
      quantity: 2,
      available: true,
      perfumeSlug: expect.any(String),
    });
    expect(byVariant[v30]).toMatchObject({ available: false });
    const other = await createUser();
    expect(
      (await request(app).get(`/api/v1/orders/${order.id}/reorder`).set(other.auth)).status,
    ).toBe(404);
  });

  it('lets customers cancel pending orders only', async () => {
    await addToCart(customer, v30, 1);
    const order = (await checkout(customer)).body.data;
    const res = await request(app)
      .post(`/api/v1/orders/${order.id}/cancel`)
      .set(customer.auth)
      .send({ reason: 'Changed mind' });
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('cancelled');
    expect(res.body.data.timeline.map((t: { status: string }) => t.status)).toEqual([
      'pending',
      'cancelled',
    ]);
    const again = await request(app)
      .post(`/api/v1/orders/${order.id}/cancel`)
      .set(customer.auth)
      .send({});
    expect(again.status).toBe(409);
  });

  it('accepts bank transfer proof for verification', async () => {
    await addToCart(customer, v30, 1);
    const order = (await checkout(customer, { paymentMethod: 'bank_transfer' })).body.data;
    const res = await request(app)
      .post(`/api/v1/orders/${order.id}/payment-proof`)
      .set(customer.auth)
      .send({ reference: 'TRX-889911' });
    expect(res.status).toBe(200);
    expect(res.body.data.paymentStatus).toBe('pending_verification');
    expect(res.body.data.payment).toMatchObject({
      status: 'pending_verification',
      reference: 'TRX-889911',
    });
  });
});
