import type { OrderStatus } from '@khas/shared';

/**
 * Allowed order status transitions (D-013). Kept in code so no setting can
 * bypass it. Side-effects of special transitions:
 * - pending → confirmed       reserves materials (orders.confirm)
 * - confirmed → in_production issues materials (production.start)
 * - * → cancelled             releases reservations / requires reconciliation
 */
export const ORDER_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['in_production', 'cancelled'],
  in_production: ['quality_check', 'cancelled'],
  quality_check: ['packaging', 'in_production', 'cancelled'],
  packaging: ['ready_for_dispatch', 'cancelled'],
  ready_for_dispatch: ['shipped', 'cancelled'],
  shipped: ['delivered'],
  delivered: [],
  cancelled: [],
};

/** Transitions that must go through a dedicated endpoint because of side-effects. */
export const GUARDED_TRANSITIONS: readonly `${OrderStatus}->${OrderStatus}`[] = [
  'pending->confirmed',
  'confirmed->in_production',
];

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return ORDER_TRANSITIONS[from].includes(to);
}

export const isGuarded = (from: OrderStatus, to: OrderStatus) =>
  GUARDED_TRANSITIONS.includes(`${from}->${to}`);

/** Statuses after which materials have physically been issued. */
export const PRODUCTION_STARTED: readonly OrderStatus[] = [
  'in_production',
  'quality_check',
  'packaging',
  'ready_for_dispatch',
  'shipped',
  'delivered',
];

/** Customer-facing timeline steps, in order. */
export const CUSTOMER_TIMELINE: readonly OrderStatus[] = [
  'pending',
  'confirmed',
  'in_production',
  'quality_check',
  'packaging',
  'ready_for_dispatch',
  'shipped',
  'delivered',
];
