import { describe, expect, it } from 'vitest';
import { catalogQuerySchema, slugify, variantInputSchema, variantUpdateSchema } from './catalog.js';

describe('variantInputSchema', () => {
  const base = { volumeMl: '40', label: 'Medium', price: '1250' };

  it('accepts custom sizes like 40ml and 15.5ml', () => {
    expect(variantInputSchema.parse(base).volumeMl).toBe('40');
    expect(variantInputSchema.parse({ ...base, volumeMl: 15.5 }).volumeMl).toBe('15.5');
  });

  it('rejects zero or negative volume', () => {
    expect(variantInputSchema.safeParse({ ...base, volumeMl: '0' }).success).toBe(false);
    expect(variantInputSchema.safeParse({ ...base, volumeMl: '-5' }).success).toBe(false);
  });

  it('requires discount below price', () => {
    const r = variantInputSchema.safeParse({ ...base, discountPrice: '1250' });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.path).toEqual(['discountPrice']);
  });

  it('requires max order qty >= min', () => {
    expect(variantInputSchema.safeParse({ ...base, minOrderQty: 3, maxOrderQty: 2 }).success).toBe(
      false,
    );
  });

  it('requires a version on update', () => {
    expect(variantUpdateSchema.safeParse({ price: '900' }).success).toBe(false);
    expect(variantUpdateSchema.safeParse({ price: '900', version: 1 }).success).toBe(true);
  });
});

describe('catalogQuerySchema', () => {
  it('applies defaults and coerces numbers', () => {
    const q = catalogQuerySchema.parse({ page: '2', sizeMl: '50', featured: 'true' });
    expect(q).toMatchObject({ page: 2, pageSize: 20, sizeMl: 50, featured: true, sort: 'newest' });
  });

  it('rejects unknown sort values', () => {
    expect(catalogQuerySchema.safeParse({ sort: 'random' }).success).toBe(false);
  });
});

describe('slugify', () => {
  it('creates url-safe slugs', () => {
    expect(slugify('Oud Royale — Édition 2')).toBe('oud-royale-edition-2');
    expect(slugify('  Rose & Amber!! ')).toBe('rose-amber');
  });
});
