import { and, asc, count, desc, eq, gte, ilike, lt, or, sql, type SQL } from 'drizzle-orm';
import type { Request } from 'express';
import type {
  AdminOrderQuery,
  OrderAdminUpdate,
  OrderTransitionInput,
  PaymentUpdateInput,
} from '@khas/shared';
import { db, type Executor } from '../../database/client.js';
import {
  couponRedemptions,
  coupons,
  inventoryItems,
  orderReservations,
  orders,
  orderStatusHistory,
  payments,
  productionBatches,
  profiles,
} from '../../database/schema/index.js';
import { ConflictError, NotFoundError, ValidationError } from '../../lib/errors.js';
import { endOfBusinessDay, startOfBusinessDay } from '../../lib/business-day.js';
import { toCsv, type CsvCell } from '../../lib/csv.js';
import { money } from '../../lib/decimal.js';
import { offsetFor } from '../../lib/http.js';
import { audit } from '../audit/audit.service.js';
import {
  batchStatuses,
  cancelBatchesForOrder,
  startProductionForOrder,
} from '../production/production.service.js';
import { releaseForOrder, reserveForOrder } from '../production/reservations.service.js';
import { customerOrder } from './orders.dto.js';
import { enqueueEmail, orderUrl } from '../notifications/notifications.service.js';
import { NOTIFY_STATUSES } from '../notifications/templates.js';
import { loadOrderParts, lockOrder, transitionOrder, type OrderRow } from './orders.repository.js';
import { ORDER_TRANSITIONS } from './order-status.js';

const escapeLike = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

function orderFilters(q: Omit<AdminOrderQuery, 'page' | 'pageSize' | 'sort'>) {
  const conds: (SQL | undefined)[] = [];
  if (q.status) conds.push(eq(orders.status, q.status));
  if (q.paymentStatus) conds.push(eq(orders.paymentStatus, q.paymentStatus));
  if (q.paymentMethod) conds.push(eq(orders.paymentMethod, q.paymentMethod));
  if (q.from) conds.push(gte(orders.createdAt, startOfBusinessDay(q.from)));
  if (q.to) conds.push(lt(orders.createdAt, endOfBusinessDay(q.to)));
  if (q.q) {
    const term = `%${escapeLike(q.q)}%`;
    conds.push(
      or(
        ilike(orders.orderNumber, term),
        ilike(orders.shipName, term),
        ilike(orders.shipPhone, term),
        ilike(profiles.email, term),
      ),
    );
  }
  return and(...conds);
}

export async function listOrders(q: AdminOrderQuery) {
  const where = orderFilters(q);
  const order =
    q.sort === 'oldest'
      ? asc(orders.createdAt)
      : q.sort === 'total_desc'
        ? desc(orders.grandTotal)
        : desc(orders.createdAt);
  const [rows, [totalRow]] = await Promise.all([
    db()
      .select({
        id: orders.id,
        orderNumber: orders.orderNumber,
        status: orders.status,
        paymentMethod: orders.paymentMethod,
        paymentStatus: orders.paymentStatus,
        grandTotal: orders.grandTotal,
        customerName: orders.shipName,
        customerPhone: orders.shipPhone,
        customerEmail: profiles.email,
        city: orders.shipCity,
        createdAt: orders.createdAt,
        itemCount: sql<number>`(select coalesce(sum(quantity), 0)::int from order_items where order_id = ${orders.id})`,
      })
      .from(orders)
      .innerJoin(profiles, eq(profiles.id, orders.userId))
      .where(where)
      .orderBy(order, desc(orders.id))
      .limit(q.pageSize)
      .offset(offsetFor(q.page, q.pageSize)),
    db()
      .select({ total: count() })
      .from(orders)
      .innerJoin(profiles, eq(profiles.id, orders.userId))
      .where(where),
  ]);
  return { data: rows, total: totalRow?.total ?? 0 };
}

export const EXPORT_LIMIT = 10_000;

/** All orders matching the filters (newest first, capped) as CSV rows. */
export async function exportOrders(q: AdminOrderQuery, showFinance: boolean) {
  const rows = await db()
    .select({
      order: orders,
      email: profiles.email,
      items: sql<string>`(select string_agg(perfume_name || ' ' || volume_ml::text || 'ml x' || quantity, '; ' order by created_at) from order_items where order_id = ${orders.id})`,
      cost: sql<
        string | null
      >`(select sum(coalesce(c.actual_qty, c.issued_qty) * c.unit_cost) from production_consumptions c join production_batches b on b.id = c.batch_id where b.order_id = ${orders.id} and b.status = 'completed')`,
    })
    .from(orders)
    .innerJoin(profiles, eq(profiles.id, orders.userId))
    .where(orderFilters(q))
    .orderBy(desc(orders.createdAt), desc(orders.id))
    .limit(EXPORT_LIMIT);
  const header = [
    'Order number',
    'Placed at',
    'Status',
    'Customer',
    'Phone',
    'Email',
    'City',
    'Items',
    'Payment method',
    'Payment status',
    'Subtotal',
    'Discount',
    'Delivery',
    'Total',
    'Coupon',
    'Courier',
    'Tracking',
    ...(showFinance ? ['Material cost'] : []),
  ];
  const data: CsvCell[][] = rows.map(({ order: o, email, items, cost }) => [
    o.orderNumber,
    o.createdAt,
    o.status,
    o.shipName,
    o.shipPhone,
    email,
    o.shipCity,
    items,
    o.paymentMethod,
    o.paymentStatus,
    o.subtotal,
    o.discountTotal,
    o.deliveryCharge,
    o.grandTotal,
    o.couponCode,
    o.courierName,
    o.trackingNumber,
    ...(showFinance ? [cost == null ? null : money(cost)] : []),
  ]);
  return { csv: toCsv(header, data), truncated: rows.length === EXPORT_LIMIT };
}

export async function getAdminOrder(ex: Executor, id: string) {
  const [row] = await ex
    .select({ order: orders, email: profiles.email, fullName: profiles.fullName })
    .from(orders)
    .innerJoin(profiles, eq(profiles.id, orders.userId))
    .where(eq(orders.id, id));
  if (!row) throw new NotFoundError('Order');
  const parts = await loadOrderParts(ex, id);
  const [history, reservations, batches] = await Promise.all([
    ex
      .select({ h: orderStatusHistory, actorEmail: profiles.email })
      .from(orderStatusHistory)
      .leftJoin(profiles, eq(profiles.id, orderStatusHistory.actorId))
      .where(eq(orderStatusHistory.orderId, id))
      .orderBy(asc(orderStatusHistory.createdAt)),
    ex
      .select({ r: orderReservations, itemName: inventoryItems.name, unit: inventoryItems.unit })
      .from(orderReservations)
      .innerJoin(inventoryItems, eq(inventoryItems.id, orderReservations.itemId))
      .where(eq(orderReservations.orderId, id))
      .orderBy(asc(inventoryItems.name)),
    ex
      .select({
        id: productionBatches.id,
        batchNumber: productionBatches.batchNumber,
        orderItemId: productionBatches.orderItemId,
        status: productionBatches.status,
        bottleCount: productionBatches.bottleCount,
        startedAt: productionBatches.startedAt,
        completedAt: productionBatches.completedAt,
      })
      .from(productionBatches)
      .where(eq(productionBatches.orderId, id))
      .orderBy(asc(productionBatches.createdAt)),
  ]);
  const o = row.order;
  return {
    ...customerOrder(o, parts),
    userId: o.userId,
    customer: { email: row.email, fullName: row.fullName },
    adminNotes: o.adminNotes,
    cancelledReason: o.cancelledReason,
    allowedTransitions: ORDER_TRANSITIONS[o.status],
    history: history.map(({ h, actorEmail }) => ({ ...h, actorEmail })),
    payments: parts.payments,
    reservations: reservations.map(({ r, itemName, unit }) => ({ ...r, itemName, unit })),
    batches,
  };
}

/** Gives a cancelled order's coupon use back. */
export async function reverseCoupon(ex: Executor, order: OrderRow) {
  if (!order.couponId) return;
  const removed = await ex
    .delete(couponRedemptions)
    .where(eq(couponRedemptions.orderId, order.id))
    .returning();
  if (removed.length) {
    await ex
      .update(coupons)
      .set({ usedCount: sql`greatest(${coupons.usedCount} - 1, 0)` })
      .where(eq(coupons.id, order.couponId));
  }
}

/**
 * Moves an order through the state machine with its side effects in the
 * same transaction (spec §4.10, §6.5):
 *  - confirm: reserve materials with the active formula (all-or-nothing)
 *  - in_production: create batches and issue reserved materials
 *  - quality_check / packaging: production batches must be ready
 *  - shipped: courier and tracking required
 *  - cancelled: release reservations, cancel open batches, reverse coupon
 */
export async function transition(req: Request, orderId: string, input: OrderTransitionInput) {
  const actor = req.user!.id;
  await db().transaction(async (tx) => {
    const before = await lockOrder(tx, orderId);
    const extra: Partial<OrderRow> = {};

    switch (input.to) {
      case 'confirmed':
        if (before.status === 'pending') await reserveForOrder(tx, orderId, actor);
        break;
      case 'in_production':
        if (before.status === 'confirmed') await startProductionForOrder(tx, orderId, actor);
        break;
      case 'quality_check': {
        const statuses = await batchStatuses(tx, orderId);
        if (statuses.some((s) => s === 'planned' || s === 'in_production')) {
          throw new ConflictError('Finish production of every batch first', {
            reason: 'BATCHES_IN_PRODUCTION',
          });
        }
        break;
      }
      case 'packaging': {
        const statuses = await batchStatuses(tx, orderId);
        if (statuses.some((s) => s !== 'completed')) {
          throw new ConflictError('Every batch must pass quality check first', {
            reason: 'BATCHES_NOT_COMPLETED',
          });
        }
        break;
      }
      case 'shipped': {
        const courierName = input.courierName ?? before.courierName;
        const trackingNumber = input.trackingNumber ?? before.trackingNumber;
        if (!courierName || !trackingNumber)
          throw new ValidationError('Courier and tracking number are required to ship');
        Object.assign(extra, { courierName, trackingNumber });
        break;
      }
      case 'delivered':
        // Best sellers rank by units actually delivered.
        await tx.execute(sql`
          update perfumes p set popularity_score = p.popularity_score + s.units
          from (select perfume_id, sum(quantity)::int as units from order_items
                where order_id = ${orderId} group by perfume_id) s
          where p.id = s.perfume_id`);
        break;
      case 'cancelled': {
        if (!input.note) throw new ValidationError('A cancellation reason is required');
        extra.cancelledReason = input.note;
        break;
      }
    }

    const after = await transitionOrder(tx, before, input.to, {
      actorId: actor,
      note: input.note ?? null,
      customerVisible: input.customerVisible,
      extra,
    });

    if (input.customerVisible && NOTIFY_STATUSES.includes(input.to)) {
      const [customer] = await tx
        .select({ email: profiles.email })
        .from(profiles)
        .where(eq(profiles.id, before.userId));
      await enqueueEmail(tx, customer?.email, 'order_status', {
        orderNumber: before.orderNumber,
        customerName: before.shipName,
        status: input.to,
        note: input.note ?? null,
        courierName: after.courierName,
        trackingNumber: after.trackingNumber,
        orderUrl: orderUrl(orderId),
      });
    }
    if (input.to === 'cancelled') {
      await releaseForOrder(tx, orderId, actor, `Order ${before.orderNumber} cancelled`);
      await cancelBatchesForOrder(tx, orderId);
      await reverseCoupon(tx, before);
    }
    await audit(tx, req, {
      action: `order.${input.to}`,
      entityType: 'order',
      entityId: orderId,
      before: { status: before.status },
      after: { status: after.status, note: input.note ?? null },
    });
  });
  return getAdminOrder(db(), orderId);
}

export async function updateOrderAdmin(req: Request, orderId: string, input: OrderAdminUpdate) {
  await db().transaction(async (tx) => {
    const before = await lockOrder(tx, orderId);
    await tx.update(orders).set(input).where(eq(orders.id, orderId));
    await audit(tx, req, {
      action: 'order.update',
      entityType: 'order',
      entityId: orderId,
      before: {
        adminNotes: before.adminNotes,
        courierName: before.courierName,
        trackingNumber: before.trackingNumber,
      },
      after: input,
    });
  });
  return getAdminOrder(db(), orderId);
}

/** Payment status is tracked separately from fulfilment status (D-013). */
export async function updatePayment(req: Request, orderId: string, input: PaymentUpdateInput) {
  await db().transaction(async (tx) => {
    const before = await lockOrder(tx, orderId);
    if (input.status === 'refunded' && before.paymentStatus !== 'paid') {
      throw new ConflictError('Only paid orders can be refunded');
    }
    const [payment] = await tx
      .select()
      .from(payments)
      .where(eq(payments.orderId, orderId))
      .orderBy(desc(payments.createdAt))
      .limit(1);
    if (payment) {
      await tx
        .update(payments)
        .set({
          status: input.status,
          ...(input.reference
            ? { providerRef: input.reference, provider: payment.provider ?? before.paymentMethod }
            : {}),
          ...(input.status === 'paid' ? { verifiedBy: req.user!.id, verifiedAt: new Date() } : {}),
        })
        .where(eq(payments.id, payment.id));
    }
    await tx.update(orders).set({ paymentStatus: input.status }).where(eq(orders.id, orderId));
    await tx.insert(orderStatusHistory).values({
      orderId,
      fromStatus: before.status,
      toStatus: before.status,
      actorId: req.user!.id,
      note: `Payment marked ${input.status}${input.note ? `: ${input.note}` : ''}`,
      isCustomerVisible: false,
    });
    await audit(tx, req, {
      action: `payment.${input.status}`,
      entityType: 'order',
      entityId: orderId,
      before: { paymentStatus: before.paymentStatus },
      after: input,
    });
  });
  return getAdminOrder(db(), orderId);
}
