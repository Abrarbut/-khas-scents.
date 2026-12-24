import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { resetDatabase } from './helpers/db.js';
import { makeCategory } from './helpers/fixtures.js';
import { createUser } from './helpers/users.js';

const app = createApp();
let admin: Awaited<ReturnType<typeof createUser>>;
beforeEach(async () => {
  await resetDatabase();
  admin = await createUser(['admin']);
});

const createPerfume = (body: object = {}) =>
  request(app)
    .post('/api/v1/admin/perfumes')
    .set(admin.auth)
    .send({ name: 'Oud Royale', topNotes: ['saffron'], isActive: true, ...body });

describe('admin perfume management', () => {
  it('creates a perfume with a generated unique slug and categories', async () => {
    const cat = await makeCategory();
    const a = await createPerfume({ categoryIds: [cat.id] });
    expect(a.status).toBe(201);
    expect(a.body.data).toMatchObject({ slug: 'oud-royale', categoryIds: [cat.id], version: 1 });
    const b = await createPerfume();
    expect(b.body.data.slug).toBe('oud-royale-2');
  });

  it('rejects unknown categories', async () => {
    const res = await createPerfume({ categoryIds: ['00000000-0000-4000-8000-000000000000'] });
    expect(res.status).toBe(400);
  });

  it('updates with optimistic locking', async () => {
    const { body } = await createPerfume();
    const id = body.data.id;
    const ok = await request(app)
      .patch(`/api/v1/admin/perfumes/${id}`)
      .set(admin.auth)
      .send({ name: 'Oud Royale II', version: 1 });
    expect(ok.status).toBe(200);
    expect(ok.body.data.version).toBe(2);
    const stale = await request(app)
      .patch(`/api/v1/admin/perfumes/${id}`)
      .set(admin.auth)
      .send({ name: 'Lost update', version: 1 });
    expect(stale.status).toBe(409);
    expect(stale.body.error.details.reason).toBe('VERSION_MISMATCH');
  });

  it('archives and restores, hiding from the storefront', async () => {
    const { body } = await createPerfume();
    const id = body.data.id;
    await request(app)
      .post(`/api/v1/admin/perfumes/${id}/variants`)
      .set(admin.auth)
      .send({ volumeMl: 50, label: 'M', price: '1500' });
    expect((await request(app).get('/api/v1/perfumes/oud-royale')).status).toBe(200);
    const archived = await request(app)
      .post(`/api/v1/admin/perfumes/${id}/archive`)
      .set(admin.auth);
    expect(archived.body.data.archivedAt).toBeTruthy();
    expect((await request(app).get('/api/v1/perfumes/oud-royale')).status).toBe(404);
    const list = await request(app).get('/api/v1/admin/perfumes?status=archived').set(admin.auth);
    expect(list.body.meta.total).toBe(1);
    await request(app).post(`/api/v1/admin/perfumes/${id}/restore`).set(admin.auth);
    expect((await request(app).get('/api/v1/admin/perfumes').set(admin.auth)).body.meta.total).toBe(
      1,
    );
  });

  it('records an audit trail', async () => {
    await createPerfume();
    const { db } = await import('../src/database/client.js');
    const { adminActivityLogs } = await import('../src/database/schema/index.js');
    const logs = await db().select().from(adminActivityLogs);
    expect(logs.map((l) => l.action)).toEqual(['perfume.create']);
  });
});

describe('admin variant (size) management', () => {
  let perfumeId: string;
  beforeEach(async () => {
    perfumeId = (await createPerfume()).body.data.id;
  });
  const addVariant = (body: object) =>
    request(app).post(`/api/v1/admin/perfumes/${perfumeId}/variants`).set(admin.auth).send(body);

  it('supports custom sizes such as 40ml with independent prices', async () => {
    const res = await addVariant({
      volumeMl: 40,
      label: 'Custom',
      price: '1250',
      minOrderQty: 1,
      maxOrderQty: 5,
    });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ volumeMl: '40.00', price: '1250.00', maxOrderQty: 5 });
    const pub = await request(app).get('/api/v1/perfumes/oud-royale');
    expect(pub.body.data.variants[0]).toMatchObject({
      volumeMl: '40.00',
      effectivePrice: '1250.00',
    });
  });

  it('rejects duplicate sizes for the same perfume', async () => {
    await addVariant({ volumeMl: 50, label: 'M', price: '1500' });
    const dup = await addVariant({ volumeMl: '50.00', label: 'Again', price: '1600' });
    expect(dup.status).toBe(409);
  });

  it('validates discount against the stored price on partial update', async () => {
    const v = (await addVariant({ volumeMl: 50, label: 'M', price: '1500' })).body.data;
    const bad = await request(app)
      .patch(`/api/v1/admin/variants/${v.id}`)
      .set(admin.auth)
      .send({ discountPrice: '1600', version: 1 });
    expect(bad.status).toBe(400);
    const good = await request(app)
      .patch(`/api/v1/admin/variants/${v.id}`)
      .set(admin.auth)
      .send({ discountPrice: '1200', version: 1 });
    expect(good.status).toBe(200);
    expect(good.body.data.discountPrice).toBe('1200.00');
  });

  it('disables and archives variants', async () => {
    const v = (await addVariant({ volumeMl: 50, label: 'M', price: '1500' })).body.data;
    await request(app)
      .patch(`/api/v1/admin/variants/${v.id}`)
      .set(admin.auth)
      .send({ isActive: false, version: 1 });
    expect((await request(app).get('/api/v1/perfumes/oud-royale')).status).toBe(404);
    await request(app)
      .patch(`/api/v1/admin/variants/${v.id}`)
      .set(admin.auth)
      .send({ isActive: true, version: 2 });
    expect((await request(app).get('/api/v1/perfumes/oud-royale')).status).toBe(200);
    const del = await request(app).delete(`/api/v1/admin/variants/${v.id}`).set(admin.auth);
    expect(del.status).toBe(200);
    // Same size can be re-added after archiving.
    expect((await addVariant({ volumeMl: 50, label: 'M', price: '1700' })).status).toBe(201);
  });
});

describe('admin images and categories', () => {
  it('manages images with a single primary', async () => {
    const id = (await createPerfume()).body.data.id;
    const a = await request(app)
      .post(`/api/v1/admin/perfumes/${id}/images`)
      .set(admin.auth)
      .send({ url: 'https://img.example/a.jpg' });
    expect(a.body.data.isPrimary).toBe(true);
    const b = await request(app)
      .post(`/api/v1/admin/perfumes/${id}/images`)
      .set(admin.auth)
      .send({ url: 'https://img.example/b.jpg', isPrimary: true });
    const detail = await request(app).get(`/api/v1/admin/perfumes/${id}`).set(admin.auth);
    expect(
      detail.body.data.images
        .filter((i: { isPrimary: boolean }) => i.isPrimary)
        .map((i: { id: string }) => i.id),
    ).toEqual([b.body.data.id]);
    await request(app).delete(`/api/v1/admin/images/${b.body.data.id}`).set(admin.auth);
    const after = await request(app).get(`/api/v1/admin/perfumes/${id}`).set(admin.auth);
    expect(after.body.data.images).toEqual([
      expect.objectContaining({ id: a.body.data.id, isPrimary: true }),
    ]);
  });

  it('rejects non-url images', async () => {
    const id = (await createPerfume()).body.data.id;
    expect(
      (
        await request(app)
          .post(`/api/v1/admin/perfumes/${id}/images`)
          .set(admin.auth)
          .send({ url: 'javascript:alert(1)' })
      ).status,
    ).toBe(400);
  });

  it('creates categories and blocks deleting ones in use', async () => {
    const cat = await request(app)
      .post('/api/v1/admin/categories')
      .set(admin.auth)
      .send({ name: "Men's" });
    expect(cat.body.data.slug).toBe('men-s');
    await createPerfume({ categoryIds: [cat.body.data.id] });
    expect(
      (await request(app).delete(`/api/v1/admin/categories/${cat.body.data.id}`).set(admin.auth))
        .status,
    ).toBe(409);
    const list = await request(app).get('/api/v1/admin/categories').set(admin.auth);
    expect(list.body.data[0].perfumeCount).toBe(1);
  });

  it('manages size presets', async () => {
    const res = await request(app)
      .post('/api/v1/admin/size-presets')
      .set(admin.auth)
      .send({ volumeMl: 5, label: 'Tester' });
    expect(res.status).toBe(201);
    expect(
      (await request(app).get('/api/v1/admin/size-presets').set(admin.auth)).body.data,
    ).toHaveLength(1);
  });
});

describe('catalogue permissions', () => {
  it('forbids customers and production staff from writing', async () => {
    const customer = await createUser();
    const production = await createUser(['production_staff']);
    expect(
      (await request(app).post('/api/v1/admin/perfumes').set(customer.auth).send({ name: 'X Y' }))
        .status,
    ).toBe(403);
    expect(
      (await request(app).post('/api/v1/admin/perfumes').set(production.auth).send({ name: 'X Y' }))
        .status,
    ).toBe(403);
    expect((await request(app).get('/api/v1/admin/perfumes').set(production.auth)).status).toBe(
      200,
    );
  });
});

describe('image upload', () => {
  it('rejects non-image content even with an image content type', async () => {
    const id = (await createPerfume()).body.data.id;
    const res = await request(app)
      .post(`/api/v1/admin/perfumes/${id}/images/upload`)
      .set(admin.auth)
      .set('content-type', 'image/png')
      .send(Buffer.from('<svg onload="alert(1)"></svg>............'));
    expect(res.status).toBe(400);
  });

  it('returns 503 when storage is not configured', async () => {
    const id = (await createPerfume()).body.data.id;
    const png = Buffer.concat([
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      Buffer.alloc(32),
    ]);
    const res = await request(app)
      .post(`/api/v1/admin/perfumes/${id}/images/upload`)
      .set(admin.auth)
      .set('content-type', 'image/png')
      .send(png);
    expect(res.status).toBe(503);
  });
});
