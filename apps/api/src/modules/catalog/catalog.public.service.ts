import { and, asc, count, desc, eq, inArray, isNull, ne, sql, type SQL } from 'drizzle-orm';
import type { CatalogQuery } from '@khas/shared';
import { db } from '../../database/client.js';
import {
  categories,
  perfumeCategories,
  perfumeImages,
  perfumes,
  perfumeVariants,
} from '../../database/schema/index.js';
import { NotFoundError } from '../../lib/errors.js';
import { offsetFor } from '../../lib/http.js';
import { publicPerfumeDetail, publicPerfumeSummary } from './catalog.dto.js';

const effectivePrice = sql`coalesce(${perfumeVariants.discountPrice}, ${perfumeVariants.price})`;
const variantIsSellable = and(
  eq(perfumeVariants.isActive, true),
  isNull(perfumeVariants.archivedAt),
);

/** Correlated subquery: does this perfume have an active variant matching `extra`? */
const hasVariant = (extra?: SQL) =>
  sql`exists (select 1 from ${perfumeVariants} where ${perfumeVariants.perfumeId} = ${perfumes.id} and ${variantIsSellable}${extra ? sql` and ${extra}` : sql``})`;

const minPrice = sql<string>`(select min(${effectivePrice}) from ${perfumeVariants} where ${perfumeVariants.perfumeId} = ${perfumes.id} and ${variantIsSellable})`;

/** Escape LIKE wildcards in user input. */
const likeTerm = (q: string) => `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

export const perfumeIsVisible = and(
  eq(perfumes.isActive, true),
  isNull(perfumes.archivedAt),
  hasVariant(),
);

export async function listPerfumes(q: CatalogQuery) {
  const conditions: (SQL | undefined)[] = [perfumeIsVisible];
  if (q.q) {
    const term = likeTerm(q.q);
    conditions.push(
      sql`(${perfumes.name} ilike ${term} or ${perfumes.fragranceFamily} ilike ${term}
        or array_to_string(${perfumes.topNotes} || ${perfumes.middleNotes} || ${perfumes.baseNotes}, ' ') ilike ${term})`,
    );
  }
  if (q.category) {
    conditions.push(
      sql`exists (select 1 from ${perfumeCategories} join ${categories} on ${categories.id} = ${perfumeCategories.categoryId}
        where ${perfumeCategories.perfumeId} = ${perfumes.id} and ${categories.slug} = ${q.category} and ${categories.isActive})`,
    );
  }
  if (q.gender) conditions.push(eq(perfumes.gender, q.gender));
  if (q.featured) conditions.push(eq(perfumes.isFeatured, true));
  if (q.newArrival) conditions.push(eq(perfumes.isNewArrival, true));
  if (q.sizeMl) conditions.push(hasVariant(sql`${perfumeVariants.volumeMl} = ${q.sizeMl}`));
  if (q.minPrice || q.maxPrice) {
    const range = [
      q.minPrice ? sql`${effectivePrice} >= ${q.minPrice}` : undefined,
      q.maxPrice ? sql`${effectivePrice} <= ${q.maxPrice}` : undefined,
    ].filter(Boolean) as SQL[];
    conditions.push(hasVariant(and(...range)));
  }
  const where = and(...conditions);

  const orderBy = {
    newest: [desc(perfumes.createdAt), asc(perfumes.id)],
    price_asc: [sql`${minPrice} asc`, asc(perfumes.id)],
    price_desc: [sql`${minPrice} desc`, asc(perfumes.id)],
    popular: [desc(perfumes.popularityScore), desc(perfumes.createdAt)],
    name: [asc(perfumes.name)],
  }[q.sort];

  const [rows, [totalRow]] = await Promise.all([
    db()
      .select()
      .from(perfumes)
      .where(where)
      .orderBy(...orderBy)
      .limit(q.pageSize)
      .offset(offsetFor(q.page, q.pageSize)),
    db().select({ total: count() }).from(perfumes).where(where),
  ]);

  return { data: await hydrateSummaries(rows), total: totalRow?.total ?? 0 };
}

async function hydrateSummaries(rows: (typeof perfumes.$inferSelect)[]) {
  if (!rows.length) return [];
  const ids = rows.map((r) => r.id);
  const [variants, images] = await Promise.all([
    db()
      .select()
      .from(perfumeVariants)
      .where(and(inArray(perfumeVariants.perfumeId, ids), variantIsSellable))
      .orderBy(asc(perfumeVariants.sortOrder), asc(perfumeVariants.volumeMl)),
    db()
      .select()
      .from(perfumeImages)
      .where(inArray(perfumeImages.perfumeId, ids))
      .orderBy(desc(perfumeImages.isPrimary), asc(perfumeImages.sortOrder)),
  ]);
  return rows.map((p) =>
    publicPerfumeSummary(
      p,
      variants.filter((v) => v.perfumeId === p.id),
      images.filter((i) => i.perfumeId === p.id),
    ),
  );
}

export async function getPerfumeBySlug(slug: string) {
  const [p] = await db()
    .select()
    .from(perfumes)
    .where(and(eq(perfumes.slug, slug), perfumeIsVisible));
  if (!p) throw new NotFoundError('Perfume');

  const [variants, images, cats] = await Promise.all([
    db()
      .select()
      .from(perfumeVariants)
      .where(and(eq(perfumeVariants.perfumeId, p.id), variantIsSellable))
      .orderBy(asc(perfumeVariants.sortOrder), asc(perfumeVariants.volumeMl)),
    db()
      .select()
      .from(perfumeImages)
      .where(eq(perfumeImages.perfumeId, p.id))
      .orderBy(desc(perfumeImages.isPrimary), asc(perfumeImages.sortOrder)),
    db()
      .select({ id: categories.id, name: categories.name, slug: categories.slug })
      .from(perfumeCategories)
      .innerJoin(categories, eq(categories.id, perfumeCategories.categoryId))
      .where(and(eq(perfumeCategories.perfumeId, p.id), eq(categories.isActive, true))),
  ]);

  return publicPerfumeDetail(
    p,
    variants,
    images,
    cats.map(({ name, slug }) => ({ name, slug })),
  );
}

/** Perfumes sharing a category (falls back to same gender), excluding the current one. */
export async function relatedPerfumes(slug: string, limit = 4) {
  const [p] = await db()
    .select({ id: perfumes.id, gender: perfumes.gender })
    .from(perfumes)
    .where(eq(perfumes.slug, slug));
  if (!p) throw new NotFoundError('Perfume');
  const rows = await db()
    .select()
    .from(perfumes)
    .where(
      and(
        perfumeIsVisible,
        ne(perfumes.id, p.id),
        sql`(exists (select 1 from ${perfumeCategories} pc2 where pc2.perfume_id = ${perfumes.id}
              and pc2.category_id in (select category_id from ${perfumeCategories} where perfume_id = ${p.id}))
            ${p.gender ? sql`or ${perfumes.gender} = ${p.gender}` : sql``})`,
      ),
    )
    .orderBy(desc(perfumes.popularityScore), desc(perfumes.createdAt))
    .limit(limit);
  return hydrateSummaries(rows);
}

export async function listPublicCategories() {
  return db()
    .select({
      id: categories.id,
      name: categories.name,
      slug: categories.slug,
      description: categories.description,
    })
    .from(categories)
    .where(eq(categories.isActive, true))
    .orderBy(asc(categories.sortOrder), asc(categories.name));
}

/** Distinct active sizes across visible perfumes, for the size filter. */
export async function listAvailableSizes() {
  const rows = await db()
    .selectDistinct({ volumeMl: perfumeVariants.volumeMl })
    .from(perfumeVariants)
    .innerJoin(perfumes, eq(perfumes.id, perfumeVariants.perfumeId))
    .where(and(variantIsSellable, eq(perfumes.isActive, true), isNull(perfumes.archivedAt)))
    .orderBy(asc(perfumeVariants.volumeMl));
  return rows.map((r) => r.volumeMl);
}
