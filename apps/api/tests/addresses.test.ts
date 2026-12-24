import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { resetDatabase } from './helpers/db.js';
import { createUser } from './helpers/users.js';

const app = createApp();
beforeEach(resetDatabase);

const address = (overrides = {}) => ({
  recipientName: 'Ayesha Khan',
  phone: '0300-1234567',
  line1: 'House 12, Street 4, DHA Phase 5',
  city: 'Lahore',
  ...overrides,
});

describe('saved addresses', () => {
  it('makes the first address the default', async () => {
    const { auth } = await createUser();
    const res = await request(app).post('/api/v1/me/addresses').set(auth).send(address());
    expect(res.status).toBe(201);
    expect(res.body.data.isDefault).toBe(true);
  });

  it('keeps a single default address', async () => {
    const { auth } = await createUser();
    await request(app).post('/api/v1/me/addresses').set(auth).send(address());
    await request(app)
      .post('/api/v1/me/addresses')
      .set(auth)
      .send(address({ city: 'Karachi', isDefault: true }));
    const list = await request(app).get('/api/v1/me/addresses').set(auth);
    expect(list.body.data).toHaveLength(2);
    expect(list.body.data.filter((a: { isDefault: boolean }) => a.isDefault)).toHaveLength(1);
    expect(list.body.data[0].city).toBe('Karachi');
  });

  it('promotes another address when the default is deleted', async () => {
    const { auth } = await createUser();
    const first = await request(app).post('/api/v1/me/addresses').set(auth).send(address());
    await request(app)
      .post('/api/v1/me/addresses')
      .set(auth)
      .send(address({ city: 'Multan' }));
    const del = await request(app).delete(`/api/v1/me/addresses/${first.body.data.id}`).set(auth);
    expect(del.status).toBe(204);
    const list = await request(app).get('/api/v1/me/addresses').set(auth);
    expect(list.body.data).toEqual([expect.objectContaining({ city: 'Multan', isDefault: true })]);
  });

  it('validates required fields', async () => {
    const { auth } = await createUser();
    const res = await request(app).post('/api/v1/me/addresses').set(auth).send({ city: 'L' });
    expect(res.status).toBe(400);
    const paths = res.body.error.details.map((d: { path: string }) => d.path);
    expect(paths).toEqual(expect.arrayContaining(['recipientName', 'phone', 'line1', 'city']));
  });

  it("hides other customers' addresses", async () => {
    const alice = await createUser();
    const bob = await createUser();
    const created = await request(app).post('/api/v1/me/addresses').set(alice.auth).send(address());
    const id = created.body.data.id;
    expect(
      (
        await request(app)
          .patch(`/api/v1/me/addresses/${id}`)
          .set(bob.auth)
          .send({ city: 'Quetta' })
      ).status,
    ).toBe(404);
    expect((await request(app).delete(`/api/v1/me/addresses/${id}`).set(bob.auth)).status).toBe(
      404,
    );
    expect((await request(app).get('/api/v1/me/addresses').set(bob.auth)).body.data).toEqual([]);
  });
});
