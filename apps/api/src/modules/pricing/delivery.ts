import { dec, money } from '../../lib/decimal.js';

export interface DeliveryRule {
  city: string | null;
  charge: string;
  freeAbove: string | null;
  isActive: boolean;
}

const norm = (s: string) => s.trim().toLowerCase();

/**
 * Delivery charge (D-016): an active city rule wins over the default rule
 * (city = null). Free when the discounted subtotal reaches `freeAbove`.
 * No configured rule means free delivery.
 */
export function deliveryCharge(
  rules: DeliveryRule[],
  city: string | null | undefined,
  subtotalAfterDiscount: string,
): string {
  const active = rules.filter((r) => r.isActive);
  const rule =
    (city ? active.find((r) => r.city && norm(r.city) === norm(city)) : undefined) ??
    active.find((r) => r.city == null);
  if (!rule) return money(0);
  if (rule.freeAbove != null && dec(subtotalAfterDiscount).gte(rule.freeAbove)) return money(0);
  return money(rule.charge);
}
