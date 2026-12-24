/**
 * DEVELOPMENT ONLY: inserts clearly-labelled demo perfumes so the storefront
 * can be developed visually. Prices are the illustrative values from spec
 * §4.5 — not real business data. Refuses to run in production.
 */
import { eq } from 'drizzle-orm';
import { closeDb, db } from '../src/database/client.js';
import {
  categories,
  perfumeCategories,
  perfumes,
  perfumeVariants,
} from '../src/database/schema/index.js';
import { seedDefaults } from '../src/database/seed.js';

const DEMO = [
  {
    name: 'Demo Oud Noir',
    family: 'Woody',
    gender: 'men',
    cats: ['oud', 'mens'],
    top: ['saffron', 'bergamot'],
    mid: ['rose', 'oud'],
    base: ['amber', 'musk'],
    featured: true,
  },
  {
    name: 'Demo Rose Velvet',
    family: 'Floral',
    gender: 'women',
    cats: ['floral', 'womens'],
    top: ['pink pepper'],
    mid: ['damask rose', 'peony'],
    base: ['vanilla'],
    featured: true,
    newArrival: true,
  },
  {
    name: 'Demo Citrus Breeze',
    family: 'Fresh',
    gender: 'unisex',
    cats: ['fresh', 'unisex'],
    top: ['lemon', 'neroli'],
    mid: ['jasmine'],
    base: ['cedarwood'],
    newArrival: true,
  },
  {
    name: 'Demo Amber Sultan',
    family: 'Oriental',
    gender: 'unisex',
    cats: ['oriental', 'unisex'],
    top: ['cardamom'],
    mid: ['incense'],
    base: ['amber', 'tonka'],
    featured: true,
  },
  {
    name: 'Demo Vetiver Grove',
    family: 'Woody',
    gender: 'men',
    cats: ['woody', 'mens'],
    top: ['grapefruit'],
    mid: ['vetiver'],
    base: ['sandalwood'],
  },
  {
    name: 'Demo Musk Blanc',
    family: 'Musky',
    gender: 'women',
    cats: ['womens'],
    top: ['pear'],
    mid: ['white musk'],
    base: ['cashmere wood'],
  },
] as const;

const SIZES = [
  { volumeMl: '5', label: 'Tester', price: '250' },
  { volumeMl: '10', label: 'Small', price: '450' },
  { volumeMl: '30', label: 'Regular', price: '1000' },
  { volumeMl: '40', label: 'Custom', price: '1250' },
  { volumeMl: '50', label: 'Medium', price: '1500', discountPrice: '1350' },
  { volumeMl: '100', label: 'Large', price: '2800' },
];

async function main() {
  if (process.env.NODE_ENV === 'production')
    throw new Error('Refusing to seed demo data in production');
  await seedDefaults();
  const cats = await db().select().from(categories);
  for (const [i, d] of DEMO.entries()) {
    const slug = d.name.toLowerCase().replace(/\s+/g, '-');
    const [existing] = await db()
      .select({ id: perfumes.id })
      .from(perfumes)
      .where(eq(perfumes.slug, slug));
    if (existing) continue;
    const [p] = await db()
      .insert(perfumes)
      .values({
        name: d.name,
        slug,
        shortDescription: `A demo ${d.family.toLowerCase()} fragrance for development.`,
        description: 'Demo description. Replace with the real perfume story in the admin.',
        fragranceFamily: d.family,
        gender: d.gender,
        topNotes: [...d.top],
        middleNotes: [...d.mid],
        baseNotes: [...d.base],
        longevity: '6–8 hours',
        projection: 'Moderate',
        isActive: true,
        isFeatured: 'featured' in d && d.featured,
        isNewArrival: 'newArrival' in d && d.newArrival,
        popularityScore: 10 * (DEMO.length - i),
      })
      .returning();
    await db()
      .insert(perfumeVariants)
      .values(SIZES.map((s, sortOrder) => ({ ...s, sortOrder, perfumeId: p!.id })));
    const ids = cats.filter((c) => (d.cats as readonly string[]).includes(c.slug)).map((c) => c.id);
    if (ids.length)
      await db()
        .insert(perfumeCategories)
        .values(ids.map((categoryId) => ({ perfumeId: p!.id, categoryId })));
  }
  console.warn(`Demo catalogue ready (${DEMO.length} perfumes).`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => closeDb());
