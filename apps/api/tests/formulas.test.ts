import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { resetDatabase } from './helpers/db.js';
import { makePerfume } from './helpers/fixtures.js';
import { makeItem } from './helpers/inventory.js';
import { createUser } from './helpers/users.js';

const app = createApp();
type User = Awaited<ReturnType<typeof createUser>>;
let admin: User;
let perfumeId: string;
let v50: string;
let oil: { id: string };
let alcohol: { id: string };
let bottle: { id: string };

// Illustrative test formula only — not a real product formula.
const formulaBody = () => ({
  name: 'Version 1',
  mode: 'per_bottle',
  referenceOutputQty: '100',
  ingredients: [
    { itemId: oil.id, quantity: '20', unit: 'ml' },
    { itemId: alcohol.id, quantity: '0.08', unit: 'l' },
  ],
});

const create = () =>
  request(app)
    .post(`/api/v1/admin/perfumes/${perfumeId}/formulas`)
    .set(admin.auth)
    .send(formulaBody());

beforeEach(async () => {
  await resetDatabase();
  admin = await createUser(['admin']);
  const p = await makePerfume({}, [
    { volumeMl: '30', label: 'Regular', price: '1000' },
    { volumeMl: '50', label: 'Medium', price: '1500' },
  ]);
  perfumeId = p.perfume.id;
  v50 = p.variants[1]!.id;
  oil = await makeItem('Oud oil', 'ml', '105');
  alcohol = await makeItem('Perfumer alcohol', 'ml', '10000', { materialType: 'alcohol' });
  bottle = await makeItem('50ml bottle', 'unit', '40', { materialType: 'bottle' });
});

describe('formulas', () => {
  it('creates numbered draft versions', async () => {
    const a = await create();
    const b = await create();
    expect(a.status).toBe(201);
    expect(a.body.data).toMatchObject({ versionNumber: 1, status: 'draft' });
    expect(b.body.data.versionNumber).toBe(2);
    expect(a.body.data.ingredients).toHaveLength(2);
  });

  it('rejects incompatible units', async () => {
    const res = await request(app)
      .post(`/api/v1/admin/perfumes/${perfumeId}/formulas`)
      .set(admin.auth)
      .send({ ...formulaBody(), ingredients: [{ itemId: oil.id, quantity: '20', unit: 'g' }] });
    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/cannot be converted/);
  });

  it('activates one version at a time and locks non-drafts', async () => {
    const v1 = (await create()).body.data;
    const v2 = (await create()).body.data;
    expect(
      (await request(app).post(`/api/v1/admin/formulas/${v1.id}/activate`).set(admin.auth)).body
        .data.status,
    ).toBe('active');
    await request(app).post(`/api/v1/admin/formulas/${v2.id}/activate`).set(admin.auth);
    const list = await request(app)
      .get(`/api/v1/admin/perfumes/${perfumeId}/formulas`)
      .set(admin.auth);
    expect(
      list.body.data.map((f: { versionNumber: number; status: string }) => [
        f.versionNumber,
        f.status,
      ]),
    ).toEqual([
      [2, 'active'],
      [1, 'inactive'],
    ]);

    const edit = await request(app)
      .put(`/api/v1/admin/formulas/${v2.id}`)
      .set(admin.auth)
      .send({ ...formulaBody(), version: v2.version + 1 });
    expect(edit.status).toBe(409);
    expect(edit.body.error.details.reason).toBe('FORMULA_LOCKED');

    const copy = await request(app)
      .post(`/api/v1/admin/formulas/${v2.id}/duplicate`)
      .set(admin.auth);
    expect(copy.body.data).toMatchObject({ versionNumber: 3, status: 'draft' });
    expect(
      (await request(app).post(`/api/v1/admin/formulas/${v2.id}/archive`).set(admin.auth)).status,
    ).toBe(409);
    expect(
      (await request(app).post(`/api/v1/admin/formulas/${v1.id}/archive`).set(admin.auth)).body.data
        .status,
    ).toBe('archived');
  });

  it('edits drafts with optimistic locking', async () => {
    const v1 = (await create()).body.data;
    const ok = await request(app)
      .put(`/api/v1/admin/formulas/${v1.id}`)
      .set(admin.auth)
      .send({
        ...formulaBody(),
        name: 'Tuned',
        ingredients: [{ itemId: oil.id, quantity: '25', unit: 'ml' }],
        version: v1.version,
      });
    expect(ok.status).toBe(200);
    expect(ok.body.data.ingredients).toEqual([expect.objectContaining({ quantity: '25.0000' })]);
    const stale = await request(app)
      .put(`/api/v1/admin/formulas/${v1.id}`)
      .set(admin.auth)
      .send({ ...formulaBody(), version: v1.version });
    expect(stale.status).toBe(409);
  });

  it('computes requirements and capacity including packaging', async () => {
    const v1 = (await create()).body.data;
    await request(app).post(`/api/v1/admin/formulas/${v1.id}/activate`).set(admin.auth);
    const pack = await request(app)
      .put(`/api/v1/admin/variants/${v50}/packaging`)
      .set(admin.auth)
      .send({ items: [{ itemId: bottle.id, quantityPerUnit: '1' }] });
    expect(pack.status).toBe(200);

    const reqs = await request(app)
      .get(`/api/v1/admin/variants/${v50}/requirements?units=12`)
      .set(admin.auth);
    expect(reqs.status).toBe(200);
    const byName = Object.fromEntries(
      reqs.body.data.lines.map((l: { itemName: string }) => [l.itemName, l]),
    );
    expect(byName['Oud oil']).toMatchObject({
      required: '120.0000',
      available: '105.0000',
      shortfall: '15.0000',
    });
    expect(byName['Perfumer alcohol']).toMatchObject({ required: '480.0000', shortfall: '0.0000' });
    expect(byName['50ml bottle']).toMatchObject({ required: '12.0000' });
    expect(reqs.body.data.canProduce).toBe(false);

    const cap = await request(app)
      .get(`/api/v1/admin/perfumes/${perfumeId}/capacity`)
      .set(admin.auth);
    const sizes = Object.fromEntries(
      cap.body.data.variants.map((v: { volumeMl: string; units: number }) => [v.volumeMl, v]),
    );
    // 30 ml: 6 ml oil each → floor(105/6) = 17 (no packaging configured).
    expect(sizes['30.00'].units).toBe(17);
    // 50 ml: 10 ml oil each → 10; bottles allow 40.
    expect(sizes['50.00']).toMatchObject({ units: 10, limitingItem: { name: 'Oud oil' } });
  });

  it('is never visible to customers or order staff', async () => {
    const v1 = (await create()).body.data;
    const customer = await createUser();
    const staff = await createUser(['order_staff']);
    expect(
      (await request(app).get(`/api/v1/admin/formulas/${v1.id}`).set(customer.auth)).status,
    ).toBe(403);
    expect((await request(app).get(`/api/v1/admin/formulas/${v1.id}`).set(staff.auth)).status).toBe(
      403,
    );
    const production = await createUser(['production_staff']);
    expect(
      (await request(app).get(`/api/v1/admin/formulas/${v1.id}`).set(production.auth)).status,
    ).toBe(200);
    expect(
      (await request(app).post(`/api/v1/admin/formulas/${v1.id}/activate`).set(production.auth))
        .status,
    ).toBe(403);
  });
});
