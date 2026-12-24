import { dec, money, type DecimalInput } from '../../lib/decimal.js';

export interface PricedVariant {
  price: DecimalInput;
  discountPrice: DecimalInput | null;
}

/** Selling price after the variant-level discount (never above list price). */
export function effectiveUnitPrice(v: PricedVariant): string {
  if (v.discountPrice == null) return money(v.price);
  const d = dec(v.discountPrice);
  return money(d.lt(v.price) && d.gte(0) ? d : v.price);
}

/** Per-unit discount amount relative to list price. */
export function unitDiscount(v: PricedVariant): string {
  return money(dec(v.price).minus(effectiveUnitPrice(v)));
}

export function lineTotal(v: PricedVariant, quantity: number): string {
  return money(dec(effectiveUnitPrice(v)).times(quantity));
}

/** Discount as a whole-number percentage for display, e.g. 20 for "20% off". */
export function discountPercent(v: PricedVariant): number | null {
  if (v.discountPrice == null) return null;
  const price = dec(v.price);
  if (price.lte(0)) return null;
  const pct = price.minus(effectiveUnitPrice(v)).div(price).times(100).toDecimalPlaces(0);
  return pct.gt(0) ? pct.toNumber() : null;
}
