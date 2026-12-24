import { sql } from 'drizzle-orm';
import { check, date, index, integer, pgTable, text, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { id, qtyCol, timestamps, versionCol } from './_helpers.js';
import { perfumes, perfumeVariants } from './catalog.js';
import { formulaModeEnum, formulaStatusEnum, unitEnum } from './enums.js';
import { inventoryItems } from './inventory.js';
import { profiles } from './users.js';

export const perfumeFormulas = pgTable(
  'perfume_formulas',
  {
    id: id(),
    perfumeId: uuid('perfume_id')
      .notNull()
      .references(() => perfumes.id),
    versionNumber: integer('version_number').notNull(),
    name: text('name').notNull(),
    mode: formulaModeEnum('mode').notNull(),
    /** Finished output the ingredient quantities are written for (e.g. 100 ml bottle or 1000 ml batch). */
    referenceOutputQty: qtyCol('reference_output_qty').notNull(),
    referenceOutputUnit: unitEnum('reference_output_unit').notNull().default('ml'),
    status: formulaStatusEnum('status').notNull().default('draft'),
    effectiveFrom: date('effective_from'),
    notes: text('notes'),
    createdBy: uuid('created_by').references(() => profiles.id),
    updatedBy: uuid('updated_by').references(() => profiles.id),
    version: versionCol(),
    ...timestamps,
  },
  (t) => [
    uniqueIndex('perfume_formulas_version_uq').on(t.perfumeId, t.versionNumber),
    // At most one active formula per perfume.
    uniqueIndex('perfume_formulas_one_active_uq')
      .on(t.perfumeId)
      .where(sql`${t.status} = 'active'`),
    check('perfume_formulas_reference_positive', sql`${t.referenceOutputQty} > 0`),
  ],
);

export const formulaItems = pgTable(
  'formula_items',
  {
    id: id(),
    formulaId: uuid('formula_id')
      .notNull()
      .references(() => perfumeFormulas.id, { onDelete: 'cascade' }),
    itemId: uuid('item_id')
      .notNull()
      .references(() => inventoryItems.id),
    quantity: qtyCol('quantity').notNull(),
    unit: unitEnum('unit').notNull(),
    notes: text('notes'),
    ...timestamps,
  },
  (t) => [
    uniqueIndex('formula_items_item_uq').on(t.formulaId, t.itemId),
    check('formula_items_qty_positive', sql`${t.quantity} > 0`),
  ],
);

/** Per-unit packaging materials for a bottle size (D-010). */
export const variantPackagingItems = pgTable(
  'variant_packaging_items',
  {
    id: id(),
    variantId: uuid('variant_id')
      .notNull()
      .references(() => perfumeVariants.id, { onDelete: 'cascade' }),
    itemId: uuid('item_id')
      .notNull()
      .references(() => inventoryItems.id),
    quantityPerUnit: qtyCol('quantity_per_unit').notNull(),
    ...timestamps,
  },
  (t) => [
    uniqueIndex('variant_packaging_item_uq').on(t.variantId, t.itemId),
    index('variant_packaging_variant_idx').on(t.variantId),
    check('variant_packaging_qty_positive', sql`${t.quantityPerUnit} > 0`),
  ],
);
