import { z } from 'zod';
import { GENDERS } from '../enums/catalog.js';
import { httpUrlSchema, moneySchema, paginationQuerySchema, slugSchema } from './common.js';

const notes = z.array(z.string().trim().min(1).max(60)).max(20).default([]);
const optionalText = (max: number) => z.string().trim().max(max).nullish();

export const CATALOG_SORTS = ['newest', 'price_asc', 'price_desc', 'popular', 'name'] as const;
export type CatalogSort = (typeof CATALOG_SORTS)[number];

const boolQuery = z
  .enum(['true', 'false'])
  .transform((v) => v === 'true')
  .optional();

export const catalogQuerySchema = paginationQuerySchema.extend({
  q: z.string().trim().max(100).optional(),
  category: slugSchema.optional(),
  gender: z.enum(GENDERS).optional(),
  minPrice: moneySchema.optional(),
  maxPrice: moneySchema.optional(),
  sizeMl: z.coerce.number().positive().max(10000).optional(),
  featured: boolQuery,
  newArrival: boolQuery,
  sort: z.enum(CATALOG_SORTS).default('newest'),
});
export type CatalogQuery = z.infer<typeof catalogQuerySchema>;

/** Volume in ml: positive, up to 2 decimals. */
export const volumeSchema = z
  .union([z.string(), z.number()])
  .transform((v) => String(v).trim())
  .refine((v) => /^\d{1,6}(\.\d{1,2})?$/.test(v) && Number(v) > 0, 'Enter a positive volume in ml');

export const perfumeInputSchema = z.object({
  name: z.string().trim().min(2).max(120),
  slug: slugSchema.optional(),
  shortDescription: optionalText(300),
  description: optionalText(5000),
  fragranceFamily: optionalText(80),
  topNotes: notes,
  middleNotes: notes,
  baseNotes: notes,
  occasion: optionalText(200),
  gender: z.enum(GENDERS).nullish(),
  longevity: optionalText(80),
  projection: optionalText(80),
  isActive: z.boolean().default(false),
  isFeatured: z.boolean().default(false),
  isNewArrival: z.boolean().default(false),
  categoryIds: z.array(z.uuid()).max(20).default([]),
});
export type PerfumeInput = z.infer<typeof perfumeInputSchema>;

/** Updates require the current `version` (optimistic locking). */
export const perfumeUpdateSchema = perfumeInputSchema
  .partial()
  .extend({ version: z.number().int().positive() });
export type PerfumeUpdate = z.infer<typeof perfumeUpdateSchema>;

const variantBase = z.object({
  volumeMl: volumeSchema,
  label: z.string().trim().min(1).max(40),
  price: moneySchema,
  discountPrice: moneySchema.nullish(),
  isActive: z.boolean().default(true),
  minOrderQty: z.number().int().min(1).max(1000).default(1),
  maxOrderQty: z.number().int().min(1).max(1000).nullish(),
  sortOrder: z.number().int().min(0).max(1000).default(0),
});

const variantRules = <T extends z.ZodType<Partial<z.infer<typeof variantBase>>>>(schema: T) =>
  schema
    .refine(
      (v) =>
        v.discountPrice == null || v.price == null || Number(v.discountPrice) < Number(v.price),
      {
        path: ['discountPrice'],
        message: 'Discount price must be lower than the price',
      },
    )
    .refine(
      (v) => v.maxOrderQty == null || v.minOrderQty == null || v.maxOrderQty >= v.minOrderQty,
      {
        path: ['maxOrderQty'],
        message: 'Maximum must be at least the minimum',
      },
    );

export const variantInputSchema = variantRules(variantBase);
export type VariantInput = z.infer<typeof variantInputSchema>;

export const variantUpdateSchema = variantRules(
  variantBase.partial().extend({ version: z.number().int().positive() }),
);
export type VariantUpdate = z.infer<typeof variantUpdateSchema>;

export const categoryInputSchema = z.object({
  name: z.string().trim().min(2).max(60),
  slug: slugSchema.optional(),
  description: optionalText(500),
  sortOrder: z.number().int().min(0).max(1000).default(0),
  isActive: z.boolean().default(true),
});
export type CategoryInput = z.infer<typeof categoryInputSchema>;
export const categoryUpdateSchema = categoryInputSchema.partial();

export const sizePresetInputSchema = z.object({
  volumeMl: volumeSchema,
  label: z.string().trim().min(1).max(40),
  sortOrder: z.number().int().min(0).max(1000).default(0),
});

export const imageInputSchema = z.object({
  url: httpUrlSchema,
  storagePath: z.string().max(500).nullish(),
  altText: optionalText(200),
  sortOrder: z.number().int().min(0).max(100).default(0),
  isPrimary: z.boolean().default(false),
});
export type ImageInput = z.infer<typeof imageInputSchema>;

/** Turns a name into a URL slug. */
export function slugify(input: string): string {
  return input
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
}
