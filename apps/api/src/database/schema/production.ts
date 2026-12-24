import { sql } from 'drizzle-orm';
import {
  check,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { createdAt, id, qtyCol, timestamps, tsCol } from './_helpers.js';
import { perfumes, perfumeVariants } from './catalog.js';
import { batchStatusEnum, qcResultEnum, unitEnum } from './enums.js';
import { perfumeFormulas } from './formulas.js';
import { inventoryItems } from './inventory.js';
import { orderItems, orders } from './orders.js';
import { profiles } from './users.js';

export interface FormulaSnapshot {
  formulaId: string;
  versionNumber: number;
  mode: 'per_bottle' | 'per_batch';
  referenceOutputQty: string;
  referenceOutputUnit: string;
  lines: { itemId: string; itemName: string; quantity: string; unit: string }[];
  packaging: { itemId: string; itemName: string; quantityPerUnit: string; unit: string }[];
}

export const productionBatches = pgTable(
  'production_batches',
  {
    id: id(),
    batchNumber: text('batch_number').notNull().unique(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id),
    orderItemId: uuid('order_item_id')
      .notNull()
      .references(() => orderItems.id),
    perfumeId: uuid('perfume_id')
      .notNull()
      .references(() => perfumes.id),
    variantId: uuid('variant_id')
      .notNull()
      .references(() => perfumeVariants.id),
    bottleCount: integer('bottle_count').notNull(),
    bottleVolumeMl: numeric('bottle_volume_ml', { precision: 10, scale: 2 }).notNull(),
    finishedQtyMl: qtyCol('finished_qty_ml').notNull(),
    formulaId: uuid('formula_id').references(() => perfumeFormulas.id),
    /** Frozen copy of the formula used — later edits never change it. */
    formulaSnapshot: jsonb('formula_snapshot').$type<FormulaSnapshot>(),
    status: batchStatusEnum('status').notNull().default('planned'),
    startedAt: tsCol('started_at'),
    startedBy: uuid('started_by').references(() => profiles.id),
    completedAt: tsCol('completed_at'),
    completedBy: uuid('completed_by').references(() => profiles.id),
    notes: text('notes'),
    ...timestamps,
  },
  (t) => [
    index('production_batches_order_idx').on(t.orderId),
    index('production_batches_status_idx').on(t.status, t.completedAt),
    uniqueIndex('production_batches_order_item_uq')
      .on(t.orderItemId)
      .where(sql`${t.status} <> 'cancelled'`),
    check('production_batches_bottles_positive', sql`${t.bottleCount} > 0`),
  ],
);

export const productionConsumptions = pgTable(
  'production_consumptions',
  {
    id: id(),
    batchId: uuid('batch_id')
      .notNull()
      .references(() => productionBatches.id, { onDelete: 'cascade' }),
    itemId: uuid('item_id')
      .notNull()
      .references(() => inventoryItems.id),
    plannedQty: qtyCol('planned_qty').notNull(),
    issuedQty: qtyCol('issued_qty').notNull(),
    /** Recorded at completion; includes wastage. */
    actualQty: qtyCol('actual_qty'),
    unit: unitEnum('unit').notNull(),
    unitCost: numeric('unit_cost', { precision: 14, scale: 4 }).notNull(),
    ...timestamps,
  },
  (t) => [
    uniqueIndex('production_consumptions_item_uq').on(t.batchId, t.itemId),
    check('production_consumptions_nonneg', sql`${t.plannedQty} >= 0 and ${t.issuedQty} >= 0`),
  ],
);

export const productionWastage = pgTable(
  'production_wastage',
  {
    id: id(),
    batchId: uuid('batch_id')
      .notNull()
      .references(() => productionBatches.id, { onDelete: 'cascade' }),
    itemId: uuid('item_id')
      .notNull()
      .references(() => inventoryItems.id),
    quantity: qtyCol('quantity').notNull(),
    reason: text('reason'),
    recordedBy: uuid('recorded_by').references(() => profiles.id),
    createdAt: createdAt(),
  },
  (t) => [
    check('production_wastage_qty_positive', sql`${t.quantity} > 0`),
    index('production_wastage_batch_idx').on(t.batchId),
  ],
);

export const productionQualityChecks = pgTable(
  'production_quality_checks',
  {
    id: id(),
    batchId: uuid('batch_id')
      .notNull()
      .references(() => productionBatches.id, { onDelete: 'cascade' }),
    result: qcResultEnum('result').notNull(),
    notes: text('notes'),
    checkedBy: uuid('checked_by').references(() => profiles.id),
    checkedAt: createdAt(),
  },
  (t) => [index('production_quality_checks_batch_idx').on(t.batchId, t.checkedAt)],
);
