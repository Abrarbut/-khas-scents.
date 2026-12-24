import { eq } from 'drizzle-orm';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { db } from '../src/database/client.js';
import { perfumes } from '../src/database/schema/index.js';
import { resetDatabase } from './helpers/db.js';
import { makeCategory, makePerfume } from './helpers/fixtures.js';

const app = createApp();
beforeEach(resetDatabase);

const names = (body: { data: { name: string }[] }) => body.data.map((p) => p.name);

describe('public catalogue', () => {
  it('lists only active, non-archived perfumes with a sellable variant', async () => {
    await makePerfume({ name: 'Visible' });
    await makePerfume({ name: 'Inactive', isActive: false });
    await makePerfume({ name: 'Archived', archivedAt: new Date() });
    await makePerfume({ name: 'No sizes' }, []);
    await makePerfume({ name: 'Only disabled size' }, [
      { volumeMl: '30', label: 'R', price: '900', isActive: false },
    ]);

    const res = await request(app).get('/api/v1/perfumes');
    expect(res.status).toBe(200);
    expect(names(res.body)).toEqual(['Visible']);
    expect(res.body.meta).toEqual({ page: 1, pageSize: 20, total: 1 });
  });

  it('does not expose internal fields', async () => {
    await makePerfume({ name: 'Safe' });
    const res = await request(app).get('/api/v1/perfumes');
    const item = res.body.data[0];
    expect(item).not.toHaveProperty('popularityScore');
    expect(item).not.toHaveProperty('version');
    expect(item).not.toHaveProperty('archivedAt');
    expect(item.variants[0]).not.toHaveProperty('version');
  });

  it('paginates on the database', async () => {
    for (let i = 0; i < 5; i++) await makePerfume({ name: `P${i}` });
    const res = await request(app).get('/api/v1/perfumes?page=2&pageSize=2&sort=name');
    expect(names(res.body)).toEqual(['P2', 'P3']);
    expect(res.body.meta.total).toBe(5);
  });

  it('sorts by lowest effective price, including discounts', async () => {
    await makePerfume({ name: 'Mid' }, [{ volumeMl: '50', label: 'M', price: '2000' }]);
    await makePerfume({ name: 'Cheap via discount' }, [
      { volumeMl: '50', label: 'M', price: '3000', discountPrice: '900' },
    ]);
    await makePerfume({ name: 'Pricey' }, [{ volumeMl: '50', label: 'M', price: '5000' }]);
    const asc = await request(app).get('/api/v1/perfumes?sort=price_asc');
    expect(names(asc.body)).toEqual(['Cheap via discount', 'Mid', 'Pricey']);
    expect(asc.body.data[0].priceFrom).toBe('900.00');
    const desc = await request(app).get('/api/v1/perfumes?sort=price_desc');
    expect(names(desc.body)).toEqual(['Pricey', 'Mid', 'Cheap via discount']);
  });

  it('filters by price range, size, category, gender and flags', async () => {
    const oud = await makeCategory({ name: 'Oud', slug: 'oud' });
    await makePerfume(
      { name: 'Oud Noir', gender: 'men', isFeatured: true },
      [{ volumeMl: '40', label: 'Custom', price: '1250' }],
      {
        categoryIds: [oud.id],
      },
    );
    await makePerfume({ name: 'Rose', gender: 'women', isNewArrival: true }, [
      { volumeMl: '100', label: 'L', price: '2800' },
    ]);

    const q = (s: string) =>
      request(app)
        .get(`/api/v1/perfumes?${s}`)
        .then((r) => names(r.body));
    expect(await q('minPrice=1000&maxPrice=1500')).toEqual(['Oud Noir']);
    expect(await q('sizeMl=40')).toEqual(['Oud Noir']);
    expect(await q('category=oud')).toEqual(['Oud Noir']);
    expect(await q('gender=women')).toEqual(['Rose']);
    expect(await q('featured=true')).toEqual(['Oud Noir']);
    expect(await q('newArrival=true')).toEqual(['Rose']);
  });

  it('searches by name and fragrance notes, escaping wildcards', async () => {
    await makePerfume({ name: 'Amber Night', baseNotes: ['vanilla', 'amber'] });
    await makePerfume({ name: 'Citrus Day', topNotes: ['bergamot'] });
    expect(names((await request(app).get('/api/v1/search?q=bergamot')).body)).toEqual([
      'Citrus Day',
    ]);
    expect(names((await request(app).get('/api/v1/search?q=amber')).body)).toEqual(['Amber Night']);
    expect((await request(app).get('/api/v1/search?q=%25')).body.data).toEqual([]);
    expect((await request(app).get('/api/v1/search')).status).toBe(400);
  });

  it('returns detail with only sellable variants', async () => {
    const { perfume } = await makePerfume(
      { name: 'Detail', slug: 'detail', topNotes: ['saffron'] },
      [
        { volumeMl: '10', label: 'Small', price: '450' },
        { volumeMl: '100', label: 'Large', price: '2800', isActive: false },
      ],
    );
    const res = await request(app).get('/api/v1/perfumes/detail');
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ id: perfume.id, topNotes: ['saffron'] });
    expect(res.body.data.variants.map((v: { volumeMl: string }) => v.volumeMl)).toEqual(['10.00']);
  });

  it('404s for hidden perfumes', async () => {
    await makePerfume({ slug: 'hidden', isActive: false });
    expect((await request(app).get('/api/v1/perfumes/hidden')).status).toBe(404);
  });

  it('suggests related perfumes from the same category', async () => {
    const cat = await makeCategory();
    await makePerfume({ slug: 'base' }, undefined, { categoryIds: [cat.id] });
    await makePerfume({ name: 'Sibling' }, undefined, { categoryIds: [cat.id] });
    await makePerfume({ name: 'Unrelated' });
    const res = await request(app).get('/api/v1/perfumes/base/related');
    expect(names(res.body)).toEqual(['Sibling']);
  });

  it('lists active categories and available sizes', async () => {
    await makeCategory({ name: 'Floral', slug: 'floral' });
    await makeCategory({ name: 'Hidden', slug: 'hidden', isActive: false });
    await makePerfume({}, [{ volumeMl: '15', label: 'Mini', price: '500' }]);
    expect(
      (await request(app).get('/api/v1/categories')).body.data.map((c: { slug: string }) => c.slug),
    ).toEqual(['floral']);
    expect((await request(app).get('/api/v1/sizes')).body.data).toEqual(['15.00']);
  });

  it('reflects archive immediately', async () => {
    const { perfume } = await makePerfume({ slug: 'gone' });
    await db().update(perfumes).set({ archivedAt: new Date() }).where(eq(perfumes.id, perfume.id));
    expect((await request(app).get('/api/v1/perfumes/gone')).status).toBe(404);
  });
});
