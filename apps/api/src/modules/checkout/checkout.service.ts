import { and, count, eq, isNull, or, sql } from 'drizzle-orm';
import type { CheckoutInput } from '@khas/shared';
import { db, type Tx } from '../../database/client.js';
import {
  addresses,
  couponRedemptions,
  coupons,
  orderItems,
  orders,
  orderStatusHistory,
  payments,
  profiles,
} from '../../database/schema/index.js';
import { ConflictError, NotFoundError, ValidationError } from '../../lib/errors.js';
import { newOrderNumber } from '../../lib/ids.js';
import { clearCart } from '../cart/cart.service.js';
import { customerOrder } from '../orders/orders.dto.js';
import { loadOrderParts } from '../orders/orders.repository.js';
import { unitDiscount } from '../pricing/pricing.js';
import { getSetting } from '../settings/settings.service.js';
import { quoteCart } from './quote.service.js';
import {
  enqueueAdminEmail,
  enqueueEmail,
  orderUrl,
} from '../notifications/notifications.service.js';
import type { OrderSummaryPayload } from '../notifications/templates.js';

export const IDEMPOTENCY_KEY_PATTERN = /^[A-Za-z0-9_-]{16,100}$/;

async function existingOrder(ex: Tx | ReturnType<typeof db>, userId: string, key: string) {
  const [row] = await ex
    .select()
    .from(orders)
    .where(and(eq(orders.userId, userId), eq(orders.idempotencyKey, key)));
  return row;
}

async function resolveAddress(tx: Tx, userId: string, input: CheckoutInput) {
  if (input.addressId) {
    const [a] = await tx
      .select()
      .from(addresses)
      .where(and(eq(addresses.id, input.addressId), eq(addresses.userId, userId)));
    if (!a) throw new NotFoundError('Address');
    return a;
  }
  const a = input.address!;
  if (input.saveAddress) {
    const [{ n }] = (await tx
      .select({ n: count() })
      .from(addresses)
      .where(eq(addresses.userId, userId))) as [{ n: number }];
    if (n < 10) await tx.insert(addresses).values({ ...a, userId, isDefault: n === 0 });
  }
  return {
    ...a,
    line2: a.line2 ?? null,
    postalCode: a.postalCode ?? null,
    instructions: a.instructions ?? null,
  };
}

/**
 * Places an order from the user's server cart (spec §4.8, D-012, D-021).
 * All prices are recalculated here; the same Idempotency-Key always returns
 * the same order.
 */
export async function placeOrder(userId: string, input: CheckoutInput, idempotencyKey: string) {
  const replay = await existingOrder(db(), userId, idempotencyKey);
  if (replay)
    return { order: customerOrder(replay, await loadOrderParts(db(), replay.id)), replayed: true };

  try {
    const orderId = await db().transaction(async (tx) => {
      // Serialise checkouts per customer (COD limit, coupon per-user limits).
      const [profile] = await tx
        .select()
        .from(profiles)
        .where(eq(profiles.id, userId))
        .for('update');
      if (!profile) throw new NotFoundError('Profile');

      const again = await existingOrder(tx, userId, idempotencyKey);
      if (again) return again.id;

      const enabled = await getSetting('payments.enabled', tx);
      if (!enabled.includes(input.paymentMethod))
        throw new ValidationError('This payment method is not available');

      if (input.paymentMethod === 'cod') {
        const limit = await getSetting('orders.maxPendingCodPerCustomer', tx);
        const [{ n }] = (await tx
          .select({ n: count() })
          .from(orders)
          .where(
            and(
              eq(orders.userId, userId),
              eq(orders.paymentMethod, 'cod'),
              eq(orders.status, 'pending'),
            ),
          )) as [{ n: number }];
        if (n >= limit) {
          throw new ConflictError(
            `You already have ${n} cash-on-delivery orders awaiting confirmation. Please wait for them to be confirmed.`,
            { reason: 'COD_LIMIT' },
          );
        }
      }

      const address = await resolveAddress(tx, userId, input);
      const quote = await quoteCart(
        tx,
        userId,
        { couponCode: input.couponCode, city: address.city },
        { lockCoupon: true },
      );
      if (quote.hasIssues) {
        throw new ConflictError('Some items in your cart need attention', {
          reason: 'CART_ISSUES',
          lines: quote.lines
            .filter((l) => l.issue)
            .map((l) => ({ variantId: l.variantId, issue: l.issue })),
        });
      }
      if (quote.itemCount === 0) throw new ValidationError('Your cart is empty');
      if (input.couponCode && !quote.coupon)
        throw new ValidationError(quote.couponError ?? 'Invalid coupon');

      const [order] = await tx
        .insert(orders)
        .values({
          orderNumber: newOrderNumber(),
          userId,
          paymentMethod: input.paymentMethod,
          subtotal: quote.subtotal,
          discountTotal: quote.discountTotal,
          deliveryCharge: quote.deliveryCharge,
          grandTotal: quote.grandTotal,
          currency: quote.currency,
          couponId: quote.coupon?.id ?? null,
          couponCode: quote.coupon?.code ?? null,
          shipName: address.recipientName,
          shipPhone: address.phone,
          shipLine1: address.line1,
          shipLine2: address.line2,
          shipCity: address.city,
          shipPostalCode: address.postalCode,
          shipInstructions: address.instructions,
          customerNotes: input.customerNotes ?? null,
          idempotencyKey,
        })
        .returning();

      // Immutable snapshots: later price/name changes never alter this order (spec §5.3).
      await tx.insert(orderItems).values(
        quote.lines.map((l) => ({
          orderId: order!.id,
          perfumeId: l.perfumeId,
          variantId: l.variantId,
          perfumeName: l.perfumeName,
          variantLabel: l.variantLabel,
          volumeMl: l.volumeMl,
          unitPrice: l.unitPrice,
          discountPerUnit: unitDiscount(l),
          quantity: l.quantity,
          lineTotal: l.lineTotal,
        })),
      );
      await tx
        .insert(orderStatusHistory)
        .values({ orderId: order!.id, toStatus: 'pending', actorId: userId });
      await tx
        .insert(payments)
        .values({ orderId: order!.id, method: input.paymentMethod, amount: quote.grandTotal });

      if (quote.coupon) {
        const bumped = await tx
          .update(coupons)
          .set({ usedCount: sql`${coupons.usedCount} + 1` })
          .where(
            and(
              eq(coupons.id, quote.coupon.id),
              or(isNull(coupons.usageLimit), sql`${coupons.usedCount} < ${coupons.usageLimit}`),
            ),
          )
          .returning({ id: coupons.id });
        if (!bumped.length) throw new ConflictError('This coupon has reached its usage limit');
        await tx.insert(couponRedemptions).values({
          couponId: quote.coupon.id,
          userId,
          orderId: order!.id,
          discountAmount: quote.coupon.discount,
        });
      }

      if (!profile.phone)
        await tx.update(profiles).set({ phone: address.phone }).where(eq(profiles.id, userId));
      await clearCart(tx, userId);
      const summary: OrderSummaryPayload = {
        orderNumber: order!.orderNumber,
        customerName: address.recipientName,
        paymentMethod: input.paymentMethod,
        items: quote.lines.map((l) => ({
          name: l.perfumeName,
          volumeMl: l.volumeMl,
          quantity: l.quantity,
          lineTotal: l.lineTotal,
        })),
        subtotal: quote.subtotal,
        discountTotal: quote.discountTotal,
        deliveryCharge: quote.deliveryCharge,
        grandTotal: quote.grandTotal,
        city: address.city,
        orderUrl: orderUrl(order!.id),
      };
      await enqueueEmail(tx, profile.email, 'order_placed', summary);
      await enqueueAdminEmail(tx, 'admin_new_order', summary);
      return order!.id;
    });

    const [order] = await db().select().from(orders).where(eq(orders.id, orderId));
    return { order: customerOrder(order!, await loadOrderParts(db(), orderId)), replayed: false };
  } catch (err) {
    // Two concurrent requests with the same key: the loser returns the winner's order.
    const code = (err as { cause?: { code?: string } })?.cause?.code;
    if (code === '23505') {
      const winner = await existingOrder(db(), userId, idempotencyKey);
      if (winner)
        return {
          order: customerOrder(winner, await loadOrderParts(db(), winner.id)),
          replayed: true,
        };
    }
    throw err;
  }
}
