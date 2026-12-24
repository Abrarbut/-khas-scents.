import { sql } from 'drizzle-orm';
import { boolean, check, date, index, numeric, pgTable, text, uuid } from 'drizzle-orm/pg-core';
import { createdAt, id, moneyCol, qtyCol, timestamps, versionCol } from './_helpers.js';
import { inventoryTxnTypeEnum, materialTypeEnum, unitEnum } from './enums.js';
import { profiles } from './users.js';

export const suppliers = pgTable('suppliers', {
  id: id(),
  name: text('name').notNull(),
  contactName: text('contact_name'),
  phone: text('phone'),
  email: text('email'),
  address: text('address'),
  notes: text('notes'),
  isActive: boolean('is_active').notNull().default(true),
  ...timestamps,
});

export const inventoryItems = pgTable(
  'inventory_items',
  {
    id: id(),
    sku: text('sku').notNull().unique(),
    name: text('name').notNull(),
    description: text('description'),
    materialType: materialTypeEnum('material_type').notNull(),
    unit: unitEnum('unit').notNull(),
    physicalQty: qtyCol('physical_qty').notNull().default('0'),
    reservedQty: qtyCol('reserved_qty').notNull().default('0'),
    minStockThreshold: qtyCol('min_stock_threshold').notNull().default('0'),
    /** Moving weighted-average unit cost (D-017). */
    avgUnitCost: numeric('avg_unit_cost', { precision: 14, scale: 4 }).notNull().default('0'),
    defaultSupplierId: uuid('default_supplier_id').references(() => suppliers.id),
    expiryDate: date('expiry_date'),
    storageInfo: text('storage_info'),
    isActive: boolean('is_active').notNull().default(true),
    version: versionCol(),
    ...timestamps,
  },
  (t) => [
    index('inventory_items_type_idx').on(t.materialType),
    // Final guard against negative or over-reserved stock (D-008).
    check('inventory_items_physical_nonneg', sql`${t.physicalQty} >= 0`),
    check('inventory_items_reserved_nonneg', sql`${t.reservedQty} >= 0`),
    check('inventory_items_reserved_le_physical', sql`${t.reservedQty} <= ${t.physicalQty}`),
    check('inventory_items_threshold_nonneg', sql`${t.minStockThreshold} >= 0`),
  ],
);

export const purchases = pgTable(
  'purchases',
  {
    id: id(),
    supplierId: uuid('supplier_id').references(() => suppliers.id),
    reference: text('reference'),
    purchaseDate: date('purchase_date').notNull(),
    totalCost: moneyCol('total_cost').notNull().default('0'),
    notes: text('notes'),
    createdBy: uuid('created_by').references(() => profiles.id),
    ...timestamps,
  },
  (t) => [index('purchases_date_idx').on(t.purchaseDate)],
);

export const purchaseItems = pgTable(
  'purchase_items',
  {
    id: id(),
    purchaseId: uuid('purchase_id')
      .notNull()
      .references(() => purchases.id, { onDelete: 'cascade' }),
    itemId: uuid('item_id')
      .notNull()
      .references(() => inventoryItems.id),
    quantity: qtyCol('quantity').notNull(),
    unit: unitEnum('unit').notNull(),
    unitCost: numeric('unit_cost', { precision: 14, scale: 4 }).notNull(),
    lineTotal: moneyCol('line_total').notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    index('purchase_items_purchase_idx').on(t.purchaseId),
    check('purchase_items_qty_positive', sql`${t.quantity} > 0`),
    check('purchase_items_cost_nonneg', sql`${t.unitCost} >= 0`),
  ],
);

/**
 * Immutable inventory ledger. Append-only (enforced by trigger in a
 * migration). Order / batch references are plain uuids to avoid circular
 * module dependencies; integrity is maintained by the services.
 */
export const inventoryTransactions = pgTable(
  'inventory_transactions',
  {
    id: id(),
    itemId: uuid('item_id')
      .notNull()
      .references(() => inventoryItems.id),
    type: inventoryTxnTypeEnum('type').notNull(),
    qtyBefore: qtyCol('qty_before').notNull(),
    qtyChange: qtyCol('qty_change').notNull(),
    qtyAfter: qtyCol('qty_after').notNull(),
    reservedBefore: qtyCol('reserved_before').notNull(),
    reservedChange: qtyCol('reserved_change').notNull(),
    reservedAfter: qtyCol('reserved_after').notNull(),
    unit: unitEnum('unit').notNull(),
    unitCost: numeric('unit_cost', { precision: 14, scale: 4 }),
    orderId: uuid('order_id'),
    batchId: uuid('batch_id'),
    purchaseId: uuid('purchase_id').references(() => purchases.id),
    actorId: uuid('actor_id').references(() => profiles.id),
    reason: text('reason'),
    idempotencyKey: text('idempotency_key').unique(),
    createdAt: createdAt(),
  },
  (t) => [
    index('inventory_txn_item_idx').on(t.itemId, t.createdAt),
    index('inventory_txn_order_idx').on(t.orderId),
    index('inventory_txn_batch_idx').on(t.batchId),
    index('inventory_txn_type_idx').on(t.type),
    check('inventory_txn_qty_after_nonneg', sql`${t.qtyAfter} >= 0`),
    check('inventory_txn_reserved_after_nonneg', sql`${t.reservedAfter} >= 0`),
  ],
);
