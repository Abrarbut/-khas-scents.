import { and, asc, eq } from 'drizzle-orm';
import type { OrderStatus } from '@khas/shared';
import type { Executor } from '../../database/client.js';
import { orderItems, orders, orderStatusHistory, payments } from '../../database/schema/index.js';
import { ConflictError, NotFoundError } from '../../lib/errors.js';
import { canTransition } from './order-status.js';

export type OrderRow = typeof orders.$inferSelect;

export async function lockOrder(ex: Executor, orderId: string): Promise<OrderRow> {
  const [row] = await ex.select().from(orders).where(eq(orders.id, orderId)).for('update');
  if (!row) throw new NotFoundError('Order');
  return row;
}

/**
 * The single place an order's status changes. Validates the transition
 * against the state machine and records history. Callers must hold the
 * order row lock (lockOrder) in the same transaction.
 */
export async function transitionOrder(
  ex: Executor,
  order: OrderRow,
  to: OrderStatus,
  opts: {
    actorId: string | null;
    note?: string | null;
    customerVisible?: boolean;
    extra?: Partial<OrderRow>;
  },
): Promise<OrderRow> {
  if (!canTransition(order.status, to)) {
    throw new ConflictError(`Cannot change order from ${order.status} to ${to}`, {
      reason: 'INVALID_TRANSITION',
      from: order.status,
      to,
    });
  }
  const now = new Date();
  const [updated] = await ex
    .update(orders)
    .set({
      ...opts.extra,
      status: to,
      ...(to === 'confirmed' ? { confirmedAt: now } : {}),
      ...(to === 'delivered' ? { deliveredAt: now } : {}),
      ...(to === 'cancelled' ? { cancelledAt: now } : {}),
    })
    .where(and(eq(orders.id, order.id), eq(orders.status, order.status)))
    .returning();
  if (!updated) throw new ConflictError('Order was updated concurrently. Reload and try again.');
  await ex.insert(orderStatusHistory).values({
    orderId: order.id,
    fromStatus: order.status,
    toStatus: to,
    actorId: opts.actorId,
    note: opts.note ?? null,
    isCustomerVisible: opts.customerVisible ?? true,
  });
  return updated;
}

export async function loadOrderParts(ex: Executor, orderId: string) {
  const [items, history, pays] = await Promise.all([
    ex
      .select()
      .from(orderItems)
      .where(eq(orderItems.orderId, orderId))
      .orderBy(asc(orderItems.createdAt)),
    ex
      .select()
      .from(orderStatusHistory)
      .where(eq(orderStatusHistory.orderId, orderId))
      .orderBy(asc(orderStatusHistory.createdAt)),
    ex
      .select()
      .from(payments)
      .where(eq(payments.orderId, orderId))
      .orderBy(asc(payments.createdAt)),
  ]);
  return { items, history, payments: pays };
}
