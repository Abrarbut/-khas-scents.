import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  integer,
  numeric,
  pgTable,
  primaryKey,
  text,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { id, moneyCol, timestamps, tsCol, versionCol } from './_helpers.js';
import { genderEnum } from './enums.js';

export const categories = pgTable('categories', {
  id: id(),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  description: text('description'),
  sortOrder: integer('sort_order').notNull().default(0),
  isActive: boolean('is_active').notNull().default(true),
  ...timestamps,
});

export const perfumes = pgTable(
  'perfumes',
  {
    id: id(),
    name: text('name').notNull(),
    slug: text('slug').notNull().unique(),
    shortDescription: text('short_description'),
    description: text('description'),
    fragranceFamily: text('fragrance_family'),
    topNotes: text('top_notes')
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    middleNotes: text('middle_notes')
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    baseNotes: text('base_notes')
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    occasion: text('occasion'),
    gender: genderEnum('gender'),
    longevity: text('longevity'),
    projection: text('projection'),
    isActive: boolean('is_active').notNull().default(false),
    isFeatured: boolean('is_featured').notNull().default(false),
    isNewArrival: boolean('is_new_arrival').notNull().default(false),
    /** Denormalised units sold, updated on delivery; used for "popular" sort. */
    popularityScore: integer('popularity_score').notNull().default(0),
    archivedAt: tsCol('archived_at'),
    version: versionCol(),
    ...timestamps,
  },
  (t) => [
    index('perfumes_listing_idx').on(t.isActive, t.archivedAt),
    index('perfumes_created_idx').on(t.createdAt),
    index('perfumes_name_trgm_idx').using('gin', sql`${t.name} gin_trgm_ops`),
  ],
);

export const perfumeCategories = pgTable(
  'perfume_categories',
  {
    perfumeId: uuid('perfume_id')
      .notNull()
      .references(() => perfumes.id, { onDelete: 'cascade' }),
    categoryId: uuid('category_id')
      .notNull()
      .references(() => categories.id, { onDelete: 'cascade' }),
  },
  (t) => [
    primaryKey({ columns: [t.perfumeId, t.categoryId] }),
    index('perfume_categories_category_idx').on(t.categoryId),
  ],
);

export const perfumeImages = pgTable(
  'perfume_images',
  {
    id: id(),
    perfumeId: uuid('perfume_id')
      .notNull()
      .references(() => perfumes.id, { onDelete: 'cascade' }),
    storagePath: text('storage_path'),
    url: text('url').notNull(),
    altText: text('alt_text'),
    sortOrder: integer('sort_order').notNull().default(0),
    isPrimary: boolean('is_primary').notNull().default(false),
    ...timestamps,
  },
  (t) => [index('perfume_images_perfume_idx').on(t.perfumeId)],
);

export const perfumeVariants = pgTable(
  'perfume_variants',
  {
    id: id(),
    perfumeId: uuid('perfume_id')
      .notNull()
      .references(() => perfumes.id),
    volumeMl: numeric('volume_ml', { precision: 10, scale: 2 }).notNull(),
    label: text('label').notNull(),
    price: moneyCol('price').notNull(),
    discountPrice: moneyCol('discount_price'),
    isActive: boolean('is_active').notNull().default(true),
    minOrderQty: integer('min_order_qty').notNull().default(1),
    maxOrderQty: integer('max_order_qty'),
    sortOrder: integer('sort_order').notNull().default(0),
    archivedAt: tsCol('archived_at'),
    version: versionCol(),
    ...timestamps,
  },
  (t) => [
    index('perfume_variants_perfume_idx').on(t.perfumeId),
    index('perfume_variants_price_idx').on(t.price),
    uniqueIndex('perfume_variants_volume_uq')
      .on(t.perfumeId, t.volumeMl)
      .where(sql`${t.archivedAt} is null`),
    check('perfume_variants_volume_positive', sql`${t.volumeMl} > 0`),
    check('perfume_variants_price_nonneg', sql`${t.price} >= 0`),
    check(
      'perfume_variants_discount_valid',
      sql`${t.discountPrice} is null or (${t.discountPrice} >= 0 and ${t.discountPrice} < ${t.price})`,
    ),
    check('perfume_variants_min_qty', sql`${t.minOrderQty} >= 1`),
    check(
      'perfume_variants_max_qty',
      sql`${t.maxOrderQty} is null or ${t.maxOrderQty} >= ${t.minOrderQty}`,
    ),
  ],
);

/** Suggested sizes offered in the admin when creating variants. */
export const sizePresets = pgTable(
  'size_presets',
  {
    id: id(),
    volumeMl: numeric('volume_ml', { precision: 10, scale: 2 }).notNull().unique(),
    label: text('label').notNull(),
    sortOrder: integer('sort_order').notNull().default(0),
    ...timestamps,
  },
  (t) => [check('size_presets_volume_positive', sql`${t.volumeMl} > 0`)],
);
