import type { perfumeImages, perfumes, perfumeVariants } from '../../database/schema/index.js';
import { discountPercent, effectiveUnitPrice } from '../pricing/pricing.js';

type Perfume = typeof perfumes.$inferSelect;
type Variant = typeof perfumeVariants.$inferSelect;
type Image = typeof perfumeImages.$inferSelect;

/** Customer-safe variant shape: no internal fields. */
export function publicVariant(v: Variant) {
  return {
    id: v.id,
    volumeMl: v.volumeMl,
    label: v.label,
    price: v.price,
    discountPrice: v.discountPrice,
    effectivePrice: effectiveUnitPrice(v),
    discountPercent: discountPercent(v),
    minOrderQty: v.minOrderQty,
    maxOrderQty: v.maxOrderQty,
  };
}

export function publicImage(i: Image) {
  return { id: i.id, url: i.url, altText: i.altText, isPrimary: i.isPrimary };
}

/** Customer-safe perfume summary for listings. */
export function publicPerfumeSummary(p: Perfume, variants: Variant[], images: Image[]) {
  const primary = images.find((i) => i.isPrimary) ?? images[0];
  const pv = variants.map(publicVariant);
  const prices = pv.map((v) => Number(v.effectivePrice));
  const cheapest = pv[prices.indexOf(Math.min(...prices))];
  return {
    id: p.id,
    slug: p.slug,
    name: p.name,
    shortDescription: p.shortDescription,
    fragranceFamily: p.fragranceFamily,
    gender: p.gender,
    isFeatured: p.isFeatured,
    isNewArrival: p.isNewArrival,
    image: primary ? publicImage(primary) : null,
    priceFrom: cheapest?.effectivePrice ?? null,
    hasDiscount: pv.some((v) => v.discountPercent != null),
    variants: pv,
  };
}

export function publicPerfumeDetail(
  p: Perfume,
  variants: Variant[],
  images: Image[],
  categories: { name: string; slug: string }[],
) {
  return {
    ...publicPerfumeSummary(p, variants, images),
    description: p.description,
    topNotes: p.topNotes,
    middleNotes: p.middleNotes,
    baseNotes: p.baseNotes,
    occasion: p.occasion,
    longevity: p.longevity,
    projection: p.projection,
    images: images.map(publicImage),
    categories,
  };
}
