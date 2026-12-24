import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { resetDatabase } from './helpers/db.js';
import { createUser } from './helpers/users.js';

const app = createApp();
let admin: Awaited<ReturnType<typeof createUser>>;

beforeEach(async () => {
  await resetDatabase();
  admin = await createUser(['admin']);
});

describe('testimonials', () => {
  it('shows only active reviews publicly, in order, without admin fields', async () => {
    const add = (body: object) =>
      request(app).post('/api/v1/admin/testimonials').set(admin.auth).send(body);
    const b = await add({
      authorName: 'Bilal',
      quote: 'Smells amazing all day.',
      rating: 5,
      sortOrder: 2,
    });
    await add({ authorName: 'Ayesha', quote: 'Perfect gift for my sister.', sortOrder: 1 });
    await add({ authorName: 'Hidden', quote: 'Not approved yet.', isActive: false });
    expect(b.status).toBe(201);

    const pub = await request(app).get('/api/v1/testimonials');
    expect(pub.body.data.map((t: { authorName: string }) => t.authorName)).toEqual([
      'Ayesha',
      'Bilal',
    ]);
    expect(pub.body.data[0]).not.toHaveProperty('isActive');

    const edited = await request(app)
      .put(`/api/v1/admin/testimonials/${b.body.data.id}`)
      .set(admin.auth)
      .send({ authorName: 'Bilal', quote: 'Smells amazing all day.', isActive: false });
    expect(edited.status).toBe(200);
    expect((await request(app).get('/api/v1/testimonials')).body.data).toHaveLength(1);
    expect(
      (await request(app).delete(`/api/v1/admin/testimonials/${b.body.data.id}`).set(admin.auth))
        .status,
    ).toBe(204);
  });

  it('requires marketing permission to manage', async () => {
    const staff = await createUser(['production_staff']);
    const res = await request(app)
      .post('/api/v1/admin/testimonials')
      .set(staff.auth)
      .send({ authorName: 'X Y', quote: 'Some text here' });
    expect(res.status).toBe(403);
  });
});
