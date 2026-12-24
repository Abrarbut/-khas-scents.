import { and, count, eq, sql } from 'drizzle-orm';
import type { Executor } from '../../database/client.js';
import { couponRedemptions, coupons, deliveryRules } from '../../database/schema/index.js';
import { dec, money, sum } from '../../lib/decimal.js';
import { getCartLines, type CartLine } from '../cart/cart.service.js';
import { COUPON_MESSAGES, evaluateCoupon } from '../pricing/coupon.js';
import { deliveryCharge } from '../pricing/delivery.js';
import { getSetting } from '../settings/settings.service.js';

export interface Quote {
  lines: CartLine[];
  hasIssues: boolean;
  itemCount: number;
  subtotal: string;
  discountTotal: string;
  coupon: { id: string; code: string; discount: string } | null;
  couponError: string | null;
  deliveryCharge: string;
  grandTotal: string;
  currency: string;
}

export async function findCoupon(ex: Executor, code: string, opts: { lock?: boolean } = {}) {
  const q = ex
    .select()
    .from(coupons)
    .where(sql`lower(${coupons.code}) = lower(${code})`);
  const [row] = opts.lock ? await q.for('update') : await q;
  return row;
}

async function userCouponUses(ex: Executor, couponId: string, userId: string) {
  const [row] = await ex
    .select({ n: count() })
    .from(couponRedemptions)
    .where(and(eq(couponRedemptions.couponId, couponId), eq(couponRedemptions.userId, userId)));
  return row?.n ?? 0;
}

/**
 * Prices the user's server cart with current prices, coupon and delivery
 * rules. Used for display and — inside the checkout transaction, with the
 * coupon row locked — for the authoritative order totals.
 */
export async function quoteCart(
  ex: Executor,
  userId: string,
  input: { couponCode?: string | null; city?: string | null },
  opts: { lockCoupon?: boolean } = {},
): Promise<Quote> {
  const lines = await getCartLines(ex, userId);
  const valid = lines.filter((l) => !l.issue);
  const subtotal = money(sum(valid.map((l) => l.lineTotal)));

  let coupon: Quote['coupon'] = null;
  let couponError: string | null = null;
  if (input.couponCode) {
    const row = await findCoupon(ex, input.couponCode, { lock: opts.lockCoupon });
    if (!row) {
      couponError = 'This coupon code is not valid';
    } else {
      const result = evaluateCoupon(row, subtotal, await userCouponUses(ex, row.id, userId));
      if (result.ok) coupon = { id: row.id, code: row.code, discount: result.discount };
      else couponError = COUPON_MESSAGES[result.reason];
    }
  }

  const discountTotal = coupon?.discount ?? '0.00';
  const afterDiscount = money(dec(subtotal).minus(discountTotal));
  const rules = await ex.select().from(deliveryRules);
  const delivery = valid.length ? deliveryCharge(rules, input.city, afterDiscount) : '0.00';

  return {
    lines,
    hasIssues: lines.some((l) => l.issue),
    itemCount: valid.reduce((n, l) => n + l.quantity, 0),
    subtotal,
    discountTotal,
    coupon,
    couponError,
    deliveryCharge: delivery,
    grandTotal: money(dec(afterDiscount).plus(delivery)),
    currency: await getSetting('currency', ex),
  };
}
