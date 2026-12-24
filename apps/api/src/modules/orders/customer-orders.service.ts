import { and, count, desc, eq, inArray } from 'drizzle-orm';
import { db } from '../../database/client.js';
import {
  orderItems,
  orders,
  payments,
  perfumeImages,
  perfumes,
  perfumeVariants,
} from '../../database/schema/index.js';
import { effectiveUnitPrice } from '../pricing/pricing.js';
import { ConflictError, NotFoundError } from '../../lib/errors.js';
import { offsetFor } from '../../lib/http.js';
import { reverseCoupon } from './admin-orders.service.js';
import { customerOrder } from './orders.dto.js';
import { loadOrderParts, lockOrder, transitionOrder } from './orders.repository.js';

export async function listMyOrders(userId: string, page: number, pageSize: number) {
  const where = eq(orders.userId, userId);
  const [rows, [totalRow]] = await Promise.all([
    db()
      .select()
      .from(orders)
      .where(where)
      .orderBy(desc(orders.createdAt))
      .limit(pageSize)
      .offset(offsetFor(page, pageSize)),
    db().select({ total: count() }).from(orders).where(where),
  ]);
  const items = rows.length
    ? await db()
        .select()
        .from(orderItems)
        .where(
          inArray(
            orderItems.orderId,
            rows.map((r) => r.id),
          ),
        )
    : [];
  const data = rows.map((o) => ({
    id: o.id,
    orderNumber: o.orderNumber,
    status: o.status,
    paymentMethod: o.paymentMethod,
    paymentStatus: o.paymentStatus,
    grandTotal: o.grandTotal,
    currency: o.currency,
    createdAt: o.createdAt,
    itemCount: items.filter((i) => i.orderId === o.id).reduce((n, i) => n + i.quantity, 0),
    preview: items
      .filter((i) => i.orderId === o.id)
      .slice(0, 3)
      .map((i) => `${i.perfumeName} ${Number(i.volumeMl)}ml × ${i.quantity}`),
  }));
  return { data, total: totalRow?.total ?? 0 };
}

async function ownedOrder(userId: string, orderId: string) {
  const [o] = await db()
    .select()
    .from(orders)
    .where(and(eq(orders.id, orderId), eq(orders.userId, userId)));
  // 404 (not 403) so order ids cannot be probed.
  if (!o) throw new NotFoundError('Order');
  return o;
}

export async function getMyOrder(userId: string, orderId: string) {
  const o = await ownedOrder(userId, orderId);
  return customerOrder(o, await loadOrderParts(db(), o.id));
}

/** Customers may cancel only while the order is still pending (no materials reserved). */
export async function cancelMyOrder(userId: string, orderId: string, reason?: string | null) {
  await ownedOrder(userId, orderId);
  await db().transaction(async (tx) => {
    const o = await lockOrder(tx, orderId);
    if (o.status !== 'pending') {
      throw new ConflictError(
        'This order is already being prepared. Please contact us to cancel it.',
        {
          reason: 'NOT_CANCELLABLE',
        },
      );
    }
    await transitionOrder(tx, o, 'cancelled', {
      actorId: userId,
      note: reason ?? 'Cancelled by customer',
      extra: { cancelledReason: reason ?? 'Cancelled by customer' },
    });
    await reverseCoupon(tx, o);
  });
  return getMyOrder(userId, orderId);
}

/** Bank-transfer customers submit a reference (and optional screenshot URL) for verification (D-014). */
export async function submitPaymentProof(
  userId: string,
  orderId: string,
  input: { reference: string; proofUrl?: string | null },
) {
  const o = await ownedOrder(userId, orderId);
  if (o.paymentMethod !== 'bank_transfer')
    throw new ConflictError('This order is not paid by bank transfer');
  if (o.status === 'cancelled') throw new ConflictError('This order was cancelled');
  if (o.paymentStatus === 'paid') throw new ConflictError('Payment has already been verified');
  await db().transaction(async (tx) => {
    await tx
      .update(payments)
      .set({
        providerRef: input.reference,
        proofUrl: input.proofUrl ?? null,
        status: 'pending_verification',
        provider: 'bank_transfer',
      })
      .where(eq(payments.orderId, orderId));
    await tx
      .update(orders)
      .set({ paymentStatus: 'pending_verification' })
      .where(eq(orders.id, orderId));
  });
  return getMyOrder(userId, orderId);
}

/**
 * Items of a past order at TODAY's prices, for "order again". Sizes that
 * are no longer sold are returned with `available: false`; quantities are
 * clamped to the current limits. The browser adds them to its cart and the
 * server re-prices everything at checkout as usual.
 */
export async function reorderItems(userId: string, orderId: string) {
  await ownedOrder(userId, orderId);
  const rows = await db()
    .select({ item: orderItems, variant: perfumeVariants, perfume: perfumes })
    .from(orderItems)
    .innerJoin(perfumeVariants, eq(perfumeVariants.id, orderItems.variantId))
    .innerJoin(perfumes, eq(perfumes.id, orderItems.perfumeId))
    .where(eq(orderItems.orderId, orderId));
  const ids = [...new Set(rows.map((r) => r.perfume.id))];
  const images = ids.length
    ? await db()
        .select()
        .from(perfumeImages)
        .where(and(inArray(perfumeImages.perfumeId, ids), eq(perfumeImages.isPrimary, true)))
    : [];
  return rows.map(({ item, variant, perfume }) => ({
    variantId: variant.id,
    perfumeSlug: perfume.slug,
    perfumeName: perfume.name,
    variantLabel: variant.label,
    volumeMl: variant.volumeMl,
    unitPrice: effectiveUnitPrice(variant),
    imageUrl: images.find((i) => i.perfumeId === perfume.id)?.url ?? null,
    quantity: Math.max(variant.minOrderQty, Math.min(variant.maxOrderQty ?? 999, item.quantity)),
    minOrderQty: variant.minOrderQty,
    maxOrderQty: variant.maxOrderQty,
    available: variant.isActive && !variant.archivedAt && perfume.isActive && !perfume.archivedAt,
  }));
}
