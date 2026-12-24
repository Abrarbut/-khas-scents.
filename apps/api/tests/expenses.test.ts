import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { resetDatabase } from './helpers/db.js';
import { createUser } from './helpers/users.js';

const app = createApp();
let admin: Awaited<ReturnType<typeof createUser>>;
const today = new Date().toISOString().slice(0, 10);

const add = (body: object, who = admin) =>
  request(app).post('/api/v1/admin/expenses').set(who.auth).send(body);

beforeEach(async () => {
  await resetDatabase();
  admin = await createUser(['admin']);
});

describe('operating expenses', () => {
  it('records, lists with totals, edits and deletes expenses', async () => {
    const rent = await add({
      category: 'Rent',
      amount: '25000',
      incurredOn: '2026-11-01',
      description: 'Shop',
    });
    expect(rent.status).toBe(201);
    expect(rent.body.data).toMatchObject({ amount: '25000.00', incurredOn: '2026-11-01' });
    await add({ category: 'Marketing', amount: '4000.50', incurredOn: '2026-11-15' });
    await add({ category: 'Rent', amount: '25000', incurredOn: '2026-12-01' });

    const nov = await request(app)
      .get('/api/v1/admin/expenses?from=2026-11-01&to=2026-11-30')
      .set(admin.auth);
    expect(nov.body.meta).toMatchObject({
      total: 2,
      summary: {
        total: '29000.50',
        byCategory: [
          { category: 'Rent', total: '25000.00' },
          { category: 'Marketing', total: '4000.50' },
        ],
      },
    });

    const edited = await request(app)
      .put(`/api/v1/admin/expenses/${rent.body.data.id}`)
      .set(admin.auth)
      .send({ category: 'Rent', amount: '26000', incurredOn: '2026-11-01' });
    expect(edited.body.data.amount).toBe('26000.00');
    expect(
      (await request(app).delete(`/api/v1/admin/expenses/${rent.body.data.id}`).set(admin.auth))
        .status,
    ).toBe(204);
    expect(
      (await request(app).delete(`/api/v1/admin/expenses/${rent.body.data.id}`).set(admin.auth))
        .status,
    ).toBe(404);
  });

  it('rejects invalid amounts and staff without finance access', async () => {
    expect((await add({ category: 'Rent', amount: '-5', incurredOn: today })).status).toBe(400);
    const staff = await createUser(['order_staff']);
    expect((await add({ category: 'Rent', amount: '5', incurredOn: today }, staff)).status).toBe(
      403,
    );
    expect((await request(app).get('/api/v1/admin/expenses').set(staff.auth)).status).toBe(403);
  });

  it('subtracts period expenses in the dashboard profit estimate', async () => {
    await add({ category: 'Utilities', amount: '1200', incurredOn: today });
    await add({ category: 'Rent', amount: '9999', incurredOn: '2020-01-01' });
    const res = await request(app).get('/api/v1/admin/analytics/summary').set(admin.auth);
    expect(res.body.data.finance).toMatchObject({
      expenses: '1200.00',
      estimatedOperatingProfit: '-1200.00',
    });
  });
});
