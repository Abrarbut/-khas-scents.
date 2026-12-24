export const MATERIAL_TYPES = [
  'fragrance_oil',
  'base',
  'alcohol',
  'fixative',
  'additive',
  'bottle',
  'cap',
  'sprayer',
  'label',
  'box',
  'other',
] as const;
export type MaterialType = (typeof MATERIAL_TYPES)[number];

export const UNITS = ['ml', 'l', 'g', 'kg', 'unit'] as const;
export type Unit = (typeof UNITS)[number];

export const INVENTORY_TXN_TYPES = [
  'purchase',
  'reservation',
  'reservation_release',
  'production_issue',
  'return_to_stock',
  'wastage',
  'adjustment',
  'correction',
] as const;
export type InventoryTxnType = (typeof INVENTORY_TXN_TYPES)[number];
