export const ORDER_STATUSES = [
  'pending',
  'confirmed',
  'in_production',
  'quality_check',
  'packaging',
  'ready_for_dispatch',
  'shipped',
  'delivered',
  'cancelled',
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  in_production: 'In Production',
  quality_check: 'Quality Check',
  packaging: 'Packaging',
  ready_for_dispatch: 'Ready for Dispatch',
  shipped: 'Shipped',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};
