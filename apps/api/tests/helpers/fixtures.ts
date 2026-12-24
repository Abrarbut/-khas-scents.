import { randomUUID } from 'node:crypto';
import { db } from '../../src/database/client.js';
import {
  categories,
  perfumeCategories,
  perfumeImages,
  perfumes,
  perfumeVariants,
} from '../../src/database/schema/index.js';

type PerfumeRow = typeof perfumes.$inferInsert;
type VariantRow = typeof perfumeVariants.$inferInsert;

export async function makeCategory(overrides: Partial<typeof categories.$inferInsert> = {}) {
  const suffix = randomUUID().slice(0, 6);
  const [row] = await db()
    .insert(categories)
    .values({ name: `Category ${suffix}`, slug: `category-${suffix}`, ...overrides })
    .returning();
  return row!;
}

/** Creates an active perfume with the given variants (default 30ml / 50ml). */
export async function makePerfume(
  overrides: Partial<PerfumeRow> = {},
  variants: Partial<VariantRow>[] = [
    { volumeMl: '30', label: 'Regular', price: '1000' },
    { volumeMl: '50', label: 'Medium', price: '1500' },
  ],
  opts: { categoryIds?: string[]; image?: boolean } = {},
) {
  const suffix = randomUUID().slice(0, 6);
  const [p] = await db()
    .insert(perfumes)
    .values({ name: `Perfume ${suffix}`, slug: `perfume-${suffix}`, isActive: true, ...overrides })
    .returning();
  const vs = variants.length
    ? await db()
        .insert(perfumeVariants)
        .values(
          variants.map((v, i) => ({
            volumeMl: '30',
            label: 'Size',
            price: '1000',
            sortOrder: i,
            ...v,
            perfumeId: p!.id,
          })),
        )
        .returning()
    : [];
  if (opts.categoryIds?.length) {
    await db()
      .insert(perfumeCategories)
      .values(opts.categoryIds.map((categoryId) => ({ perfumeId: p!.id, categoryId })));
  }
  if (opts.image) {
    await db()
      .insert(perfumeImages)
      .values({ perfumeId: p!.id, url: `https://img.example/${suffix}.jpg`, isPrimary: true });
  }
  return { perfume: p!, variants: vs };
}
