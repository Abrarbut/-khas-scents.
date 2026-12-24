import { dec, money, min } from '../../lib/decimal.js';

export interface CouponRule {
  code: string;
  type: 'percentage' | 'fixed';
  value: string;
  minOrderTotal: string | null;
  maxDiscount: string | null;
  startsAt: Date | null;
  expiresAt: Date | null;
  usageLimit: number | null;
  perUserLimit: number | null;
  usedCount: number;
  isActive: boolean;
}

export type CouponResult =
  | { ok: true; discount: string }
  | {
      ok: false;
      reason: 'inactive' | 'not_started' | 'expired' | 'usage_limit' | 'user_limit' | 'min_total';
    };

export const COUPON_MESSAGES: Record<Exclude<CouponResult, { ok: true }>['reason'], string> = {
  inactive: 'This coupon is not valid',
  not_started: 'This coupon is not active yet',
  expired: 'This coupon has expired',
  usage_limit: 'This coupon has reached its usage limit',
  user_limit: 'You have already used this coupon',
  min_total: 'Your order does not meet the minimum for this coupon',
};

/**
 * Evaluates a coupon against an order subtotal. The discount never exceeds
 * the subtotal, and percentage discounts respect `maxDiscount`.
 */
export function evaluateCoupon(
  c: CouponRule,
  subtotal: string,
  userUses: number,
  now = new Date(),
): CouponResult {
  if (!c.isActive) return { ok: false, reason: 'inactive' };
  if (c.startsAt && now < c.startsAt) return { ok: false, reason: 'not_started' };
  if (c.expiresAt && now >= c.expiresAt) return { ok: false, reason: 'expired' };
  if (c.usageLimit != null && c.usedCount >= c.usageLimit)
    return { ok: false, reason: 'usage_limit' };
  if (c.perUserLimit != null && userUses >= c.perUserLimit)
    return { ok: false, reason: 'user_limit' };
  if (c.minOrderTotal != null && dec(subtotal).lt(c.minOrderTotal))
    return { ok: false, reason: 'min_total' };

  let discount =
    c.type === 'percentage'
      ? dec(subtotal).times(c.value).div(100).toDecimalPlaces(2)
      : dec(c.value);
  if (c.type === 'percentage' && c.maxDiscount != null) discount = min(discount, c.maxDiscount);
  discount = min(discount, subtotal);
  return { ok: true, discount: money(discount) };
}
