export const FORMULA_MODES = ['per_bottle', 'per_batch'] as const;
export type FormulaMode = (typeof FORMULA_MODES)[number];

export const FORMULA_STATUSES = ['draft', 'active', 'inactive', 'archived'] as const;
export type FormulaStatus = (typeof FORMULA_STATUSES)[number];

export const BATCH_STATUSES = [
  'planned',
  'in_production',
  'quality_check',
  'completed',
  'cancelled',
] as const;
export type BatchStatus = (typeof BATCH_STATUSES)[number];

export const RESERVATION_STATUSES = ['active', 'released', 'consumed'] as const;
export type ReservationStatus = (typeof RESERVATION_STATUSES)[number];
