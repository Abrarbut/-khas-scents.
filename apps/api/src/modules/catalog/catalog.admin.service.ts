import { and, asc, count, desc, eq, ilike, inArray, isNotNull, isNull, or, sql } from 'drizzle-orm';
import type { Request } from 'express';
import {
  slugify,
  type CategoryInput,
  type ImageInput,
  type PerfumeInput,
  type PerfumeUpdate,
  type VariantInput,
  type VariantUpdate,
} from '@khas/shared';
import { db, type Executor } from '../../database/client.js';
import {
  categories,
  perfumeCategories,
  perfumeImages,
  perfumes,
  perfumeVariants,
  sizePresets,
} from '../../database/schema/index.js';
import { dec } from '../../lib/decimal.js';
import { ConflictError, NotFoundError, ValidationError } from '../../lib/errors.js';
import { offsetFor } from '../../lib/http.js';
import { assertUpdated } from '../../lib/optimistic.js';
import { audit } from '../audit/audit.service.js';

// ---------------------------------------------------------------- slugs

async function uniqueSlug(
  ex: Executor,
  table: typeof perfumes | typeof categories,
  base: string,
  excludeId?: string,
) {
  const root = slugify(base) || 'item';
  for (let i = 1; i < 100; i++) {
    const candidate = i === 1 ? root : `${root}-${i}`;
    const [hit] = await ex.select({ id: table.id }).from(table).where(eq(table.slug, candidate));
    if (!hit || hit.id === excludeId) return candidate;
  }
  throw new ConflictError('Could not generate a unique slug');
}

// ---------------------------------------------------------------- perfumes

export interface AdminPerfumeQuery {
  page: number;
  pageSize: number;
  search?: string;
  status?: 'active' | 'inactive' | 'archived' | 'all';
}

export async function listPerfumes(q: AdminPerfumeQuery) {
  const conds = [];
  if (q.search)
    conds.push(or(ilike(perfumes.name, `%${q.search}%`), ilike(perfumes.slug, `%${q.search}%`)));
  if (q.status === 'archived') conds.push(isNotNull(perfumes.archivedAt));
  else if (q.status === 'active')
    conds.push(and(isNull(perfumes.archivedAt), eq(perfumes.isActive, true)));
  else if (q.status === 'inactive')
    conds.push(and(isNull(perfumes.archivedAt), eq(perfumes.isActive, false)));
  else if (q.status !== 'all') conds.push(isNull(perfumes.archivedAt));
  const where = conds.length ? and(...conds) : undefined;

  const [rows, [totalRow]] = await Promise.all([
    db()
      .select({
        perfume: perfumes,
        variantCount: sql<number>`(select count(*)::int from ${perfumeVariants} where ${perfumeVariants.perfumeId} = ${perfumes.id} and ${perfumeVariants.archivedAt} is null)`,
        image: sql<
          string | null
        >`(select url from ${perfumeImages} where ${perfumeImages.perfumeId} = ${perfumes.id} order by is_primary desc, sort_order limit 1)`,
      })
      .from(perfumes)
      .where(where)
      .orderBy(desc(perfumes.updatedAt))
      .limit(q.pageSize)
      .offset(offsetFor(q.page, q.pageSize)),
    db().select({ total: count() }).from(perfumes).where(where),
  ]);
  return {
    data: rows.map((r) => ({ ...r.perfume, variantCount: r.variantCount, image: r.image })),
    total: totalRow?.total ?? 0,
  };
}

export async function getPerfume(id: string) {
  const [p] = await db().select().from(perfumes).where(eq(perfumes.id, id));
  if (!p) throw new NotFoundError('Perfume');
  const [variants, images, cats] = await Promise.all([
    db()
      .select()
      .from(perfumeVariants)
      .where(and(eq(perfumeVariants.perfumeId, id), isNull(perfumeVariants.archivedAt)))
      .orderBy(asc(perfumeVariants.sortOrder), asc(perfumeVariants.volumeMl)),
    db()
      .select()
      .from(perfumeImages)
      .where(eq(perfumeImages.perfumeId, id))
      .orderBy(asc(perfumeImages.sortOrder)),
    db()
      .select({ categoryId: perfumeCategories.categoryId })
      .from(perfumeCategories)
      .where(eq(perfumeCategories.perfumeId, id)),
  ]);
  return { ...p, variants, images, categoryIds: cats.map((c) => c.categoryId) };
}

async function setCategories(ex: Executor, perfumeId: string, categoryIds: string[]) {
  const unique = [...new Set(categoryIds)];
  if (unique.length) {
    const found = await ex
      .select({ id: categories.id })
      .from(categories)
      .where(inArray(categories.id, unique));
    if (found.length !== unique.length)
      throw new ValidationError('One or more categories do not exist');
  }
  await ex.delete(perfumeCategories).where(eq(perfumeCategories.perfumeId, perfumeId));
  if (unique.length) {
    await ex
      .insert(perfumeCategories)
      .values(unique.map((categoryId) => ({ perfumeId, categoryId })));
  }
}

export async function createPerfume(req: Request, input: PerfumeInput) {
  const id = await db().transaction(async (tx) => {
    const { categoryIds, slug, ...fields } = input;
    const [row] = await tx
      .insert(perfumes)
      .values({ ...fields, slug: await uniqueSlug(tx, perfumes, slug ?? input.name) })
      .returning();
    await setCategories(tx, row!.id, categoryIds);
    await audit(tx, req, {
      action: 'perfume.create',
      entityType: 'perfume',
      entityId: row!.id,
      after: row,
    });
    return row!.id;
  });
  return getPerfume(id);
}

export async function updatePerfume(req: Request, id: string, input: PerfumeUpdate) {
  await db().transaction(async (tx) => {
    const [before] = await tx.select().from(perfumes).where(eq(perfumes.id, id));
    if (!before) throw new NotFoundError('Perfume');
    const { version, categoryIds, slug, ...fields } = input;
    const rows = await tx
      .update(perfumes)
      .set({
        ...fields,
        ...(slug ? { slug: await uniqueSlug(tx, perfumes, slug, id) } : {}),
        version: sql`${perfumes.version} + 1`,
      })
      .where(and(eq(perfumes.id, id), eq(perfumes.version, version)))
      .returning();
    const after = assertUpdated(rows, 'Perfume');
    if (categoryIds) await setCategories(tx, id, categoryIds);
    await audit(tx, req, {
      action: 'perfume.update',
      entityType: 'perfume',
      entityId: id,
      before,
      after,
    });
  });
  return getPerfume(id);
}

/** Archive (soft delete) keeps order history intact (spec §5.2). */
export async function setPerfumeArchived(req: Request, id: string, archived: boolean) {
  await db().transaction(async (tx) => {
    const rows = await tx
      .update(perfumes)
      .set({
        archivedAt: archived ? new Date() : null,
        ...(archived ? { isActive: false } : {}),
        version: sql`${perfumes.version} + 1`,
      })
      .where(eq(perfumes.id, id))
      .returning();
    if (!rows[0]) throw new NotFoundError('Perfume');
    await audit(tx, req, {
      action: archived ? 'perfume.archive' : 'perfume.restore',
      entityType: 'perfume',
      entityId: id,
    });
  });
  return getPerfume(id);
}

// ---------------------------------------------------------------- variants

function assertVariantRules(v: {
  price: string;
  discountPrice: string | null;
  minOrderQty: number;
  maxOrderQty: number | null;
}) {
  if (v.discountPrice != null && dec(v.discountPrice).gte(v.price)) {
    throw new ValidationError('Discount price must be lower than the price', [
      { path: 'discountPrice' },
    ]);
  }
  if (v.maxOrderQty != null && v.maxOrderQty < v.minOrderQty) {
    throw new ValidationError('Maximum order quantity must be at least the minimum', [
      { path: 'maxOrderQty' },
    ]);
  }
}

async function assertNoDuplicateSize(
  ex: Executor,
  perfumeId: string,
  volumeMl: string,
  excludeId?: string,
) {
  const rows = await ex
    .select({ id: perfumeVariants.id })
    .from(perfumeVariants)
    .where(
      and(
        eq(perfumeVariants.perfumeId, perfumeId),
        eq(perfumeVariants.volumeMl, volumeMl),
        isNull(perfumeVariants.archivedAt),
      ),
    );
  if (rows.some((r) => r.id !== excludeId))
    throw new ConflictError(`A ${volumeMl}ml size already exists for this perfume`);
}

export async function createVariant(req: Request, perfumeId: string, input: VariantInput) {
  return db().transaction(async (tx) => {
    const [p] = await tx
      .select({ id: perfumes.id })
      .from(perfumes)
      .where(eq(perfumes.id, perfumeId));
    if (!p) throw new NotFoundError('Perfume');
    const values = {
      ...input,
      discountPrice: input.discountPrice ?? null,
      maxOrderQty: input.maxOrderQty ?? null,
    };
    assertVariantRules(values);
    await assertNoDuplicateSize(tx, perfumeId, input.volumeMl);
    const [row] = await tx
      .insert(perfumeVariants)
      .values({ ...values, perfumeId })
      .returning();
    await audit(tx, req, {
      action: 'variant.create',
      entityType: 'variant',
      entityId: row!.id,
      after: row,
    });
    return row!;
  });
}

export async function updateVariant(req: Request, id: string, input: VariantUpdate) {
  return db().transaction(async (tx) => {
    const [before] = await tx.select().from(perfumeVariants).where(eq(perfumeVariants.id, id));
    if (!before || before.archivedAt) throw new NotFoundError('Variant');
    const { version, ...fields } = input;
    const merged = {
      price: fields.price ?? before.price,
      discountPrice:
        fields.discountPrice === undefined ? before.discountPrice : fields.discountPrice,
      minOrderQty: fields.minOrderQty ?? before.minOrderQty,
      maxOrderQty: fields.maxOrderQty === undefined ? before.maxOrderQty : fields.maxOrderQty,
    };
    assertVariantRules(merged);
    if (fields.volumeMl) await assertNoDuplicateSize(tx, before.perfumeId, fields.volumeMl, id);
    // Changing a price never alters past orders: order_items hold snapshots (spec §5.3).
    const rows = await tx
      .update(perfumeVariants)
      .set({ ...fields, version: sql`${perfumeVariants.version} + 1` })
      .where(and(eq(perfumeVariants.id, id), eq(perfumeVariants.version, version)))
      .returning();
    const after = assertUpdated(rows, 'Variant');
    await audit(tx, req, {
      action: 'variant.update',
      entityType: 'variant',
      entityId: id,
      before,
      after,
    });
    return after;
  });
}

export async function archiveVariant(req: Request, id: string) {
  return db().transaction(async (tx) => {
    const rows = await tx
      .update(perfumeVariants)
      .set({
        archivedAt: new Date(),
        isActive: false,
        version: sql`${perfumeVariants.version} + 1`,
      })
      .where(and(eq(perfumeVariants.id, id), isNull(perfumeVariants.archivedAt)))
      .returning();
    if (!rows[0]) throw new NotFoundError('Variant');
    await audit(tx, req, { action: 'variant.archive', entityType: 'variant', entityId: id });
    return rows[0];
  });
}

// ---------------------------------------------------------------- images

export async function addImage(req: Request, perfumeId: string, input: ImageInput) {
  return db().transaction(async (tx) => {
    const [p] = await tx
      .select({ id: perfumes.id })
      .from(perfumes)
      .where(eq(perfumes.id, perfumeId));
    if (!p) throw new NotFoundError('Perfume');
    const [{ n }] = (await tx
      .select({ n: count() })
      .from(perfumeImages)
      .where(eq(perfumeImages.perfumeId, perfumeId))) as [{ n: number }];
    if (n >= 12) throw new ConflictError('A perfume can have at most 12 images');
    const isPrimary = input.isPrimary || n === 0;
    if (isPrimary)
      await tx
        .update(perfumeImages)
        .set({ isPrimary: false })
        .where(eq(perfumeImages.perfumeId, perfumeId));
    const [row] = await tx
      .insert(perfumeImages)
      .values({ ...input, perfumeId, isPrimary })
      .returning();
    await audit(tx, req, {
      action: 'image.add',
      entityType: 'perfume',
      entityId: perfumeId,
      after: row,
    });
    return row!;
  });
}

export async function updateImage(req: Request, id: string, input: Partial<ImageInput>) {
  return db().transaction(async (tx) => {
    const [img] = await tx.select().from(perfumeImages).where(eq(perfumeImages.id, id));
    if (!img) throw new NotFoundError('Image');
    if (input.isPrimary) {
      await tx
        .update(perfumeImages)
        .set({ isPrimary: false })
        .where(eq(perfumeImages.perfumeId, img.perfumeId));
    }
    const [row] = await tx
      .update(perfumeImages)
      .set(input)
      .where(eq(perfumeImages.id, id))
      .returning();
    await audit(tx, req, {
      action: 'image.update',
      entityType: 'perfume',
      entityId: img.perfumeId,
      after: row,
    });
    return row!;
  });
}

export async function deleteImage(req: Request, id: string) {
  return db().transaction(async (tx) => {
    const [img] = await tx.delete(perfumeImages).where(eq(perfumeImages.id, id)).returning();
    if (!img) throw new NotFoundError('Image');
    if (img.isPrimary) {
      const [next] = await tx
        .select({ id: perfumeImages.id })
        .from(perfumeImages)
        .where(eq(perfumeImages.perfumeId, img.perfumeId))
        .orderBy(asc(perfumeImages.sortOrder))
        .limit(1);
      if (next)
        await tx
          .update(perfumeImages)
          .set({ isPrimary: true })
          .where(eq(perfumeImages.id, next.id));
    }
    await audit(tx, req, {
      action: 'image.delete',
      entityType: 'perfume',
      entityId: img.perfumeId,
      before: img,
    });
    return img;
  });
}

// ---------------------------------------------------------------- categories

export async function listCategories() {
  return db()
    .select({
      category: categories,
      perfumeCount: sql<number>`(select count(*)::int from ${perfumeCategories} where ${perfumeCategories.categoryId} = ${categories.id})`,
    })
    .from(categories)
    .orderBy(asc(categories.sortOrder), asc(categories.name))
    .then((rows) => rows.map((r) => ({ ...r.category, perfumeCount: r.perfumeCount })));
}

export async function createCategory(req: Request, input: CategoryInput) {
  return db().transaction(async (tx) => {
    const { slug, ...fields } = input;
    const [row] = await tx
      .insert(categories)
      .values({ ...fields, slug: await uniqueSlug(tx, categories, slug ?? input.name) })
      .returning();
    await audit(tx, req, {
      action: 'category.create',
      entityType: 'category',
      entityId: row!.id,
      after: row,
    });
    return row!;
  });
}

export async function updateCategory(req: Request, id: string, input: Partial<CategoryInput>) {
  return db().transaction(async (tx) => {
    const { slug, ...fields } = input;
    const [row] = await tx
      .update(categories)
      .set({ ...fields, ...(slug ? { slug: await uniqueSlug(tx, categories, slug, id) } : {}) })
      .where(eq(categories.id, id))
      .returning();
    if (!row) throw new NotFoundError('Category');
    await audit(tx, req, {
      action: 'category.update',
      entityType: 'category',
      entityId: id,
      after: row,
    });
    return row;
  });
}

/** Categories are deactivated, not deleted, when perfumes still use them. */
export async function deleteCategory(req: Request, id: string) {
  return db().transaction(async (tx) => {
    const [{ n }] = (await tx
      .select({ n: count() })
      .from(perfumeCategories)
      .where(eq(perfumeCategories.categoryId, id))) as [{ n: number }];
    if (n > 0) throw new ConflictError('Category is used by perfumes; deactivate it instead');
    const [row] = await tx.delete(categories).where(eq(categories.id, id)).returning();
    if (!row) throw new NotFoundError('Category');
    await audit(tx, req, {
      action: 'category.delete',
      entityType: 'category',
      entityId: id,
      before: row,
    });
  });
}

// ---------------------------------------------------------------- size presets

export const listSizePresets = () =>
  db().select().from(sizePresets).orderBy(asc(sizePresets.sortOrder), asc(sizePresets.volumeMl));

export async function createSizePreset(
  req: Request,
  input: { volumeMl: string; label: string; sortOrder: number },
) {
  return db().transaction(async (tx) => {
    const [row] = await tx.insert(sizePresets).values(input).returning();
    await audit(tx, req, {
      action: 'size_preset.create',
      entityType: 'size_preset',
      entityId: row!.id,
      after: row,
    });
    return row!;
  });
}

export async function deleteSizePreset(req: Request, id: string) {
  return db().transaction(async (tx) => {
    const [row] = await tx.delete(sizePresets).where(eq(sizePresets.id, id)).returning();
    if (!row) throw new NotFoundError('Size preset');
    await audit(tx, req, {
      action: 'size_preset.delete',
      entityType: 'size_preset',
      entityId: id,
      before: row,
    });
  });
}
