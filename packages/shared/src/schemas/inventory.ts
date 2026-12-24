import { z } from 'zod';
import { INVENTORY_TXN_TYPES, MATERIAL_TYPES, UNITS } from '../enums/inventory.js';
import { paginationQuerySchema } from './common.js';

const decimalString = (
  scale: number,
  opts: { allowNegative?: boolean; allowZero?: boolean } = {},
) =>
  z
    .union([z.string(), z.number()])
    .transform((v) => String(v).trim())
    .refine(
      (v) =>
        new RegExp(`^${opts.allowNegative ? '-?' : ''}\\d{1,10}(\\.\\d{1,${scale}})?$`).test(v),
      {
        message: `Enter a number with at most ${scale} decimal places`,
      },
    )
    .refine((v) => opts.allowZero || Number(v) !== 0, { message: 'Must not be zero' });

export const stockQtySchema = decimalString(4, { allowZero: true });
export const positiveQtySchema = decimalString(4);
export const signedQtySchema = decimalString(4, { allowNegative: true });
export const unitCostSchema = decimalString(4, { allowZero: true });

const optionalText = (max: number) => z.string().trim().max(max).nullish();

export const inventoryItemInputSchema = z.object({
  sku: z
    .string()
    .trim()
    .min(2)
    .max(40)
    .regex(/^[A-Za-z0-9._-]+$/, 'Letters, numbers, dot, dash and underscore only')
    .transform((v) => v.toUpperCase()),
  name: z.string().trim().min(2).max(120),
  description: optionalText(1000),
  materialType: z.enum(MATERIAL_TYPES),
  unit: z.enum(UNITS),
  minStockThreshold: stockQtySchema.default('0'),
  defaultSupplierId: z.uuid().nullish(),
  expiryDate: z.iso.date().nullish(),
  storageInfo: optionalText(300),
  isActive: z.boolean().default(true),
});
export type InventoryItemInput = z.infer<typeof inventoryItemInputSchema>;

/** Stock levels and unit are NOT editable here — use purchases/adjustments. */
export const inventoryItemUpdateSchema = inventoryItemInputSchema
  .omit({ unit: true, sku: true })
  .partial()
  .extend({ version: z.number().int().positive() });
export type InventoryItemUpdate = z.infer<typeof inventoryItemUpdateSchema>;

export const supplierInputSchema = z.object({
  name: z.string().trim().min(2).max(120),
  contactName: optionalText(120),
  phone: optionalText(30),
  email: z.union([z.literal(''), z.email()]).nullish(),
  address: optionalText(300),
  notes: optionalText(1000),
  isActive: z.boolean().default(true),
});
export type SupplierInput = z.infer<typeof supplierInputSchema>;

export const purchaseInputSchema = z.object({
  supplierId: z.uuid().nullish(),
  reference: optionalText(80),
  purchaseDate: z.iso.date(),
  notes: optionalText(1000),
  items: z
    .array(
      z.object({
        itemId: z.uuid(),
        quantity: positiveQtySchema,
        unit: z.enum(UNITS),
        unitCost: unitCostSchema,
      }),
    )
    .min(1)
    .max(100),
});
export type PurchaseInput = z.infer<typeof purchaseInputSchema>;

export const ADJUSTMENT_TYPES = ['adjustment', 'correction', 'wastage'] as const;

export const adjustmentInputSchema = z
  .object({
    itemId: z.uuid(),
    type: z.enum(ADJUSTMENT_TYPES).default('adjustment'),
    quantityChange: signedQtySchema,
    // A reason is mandatory for every manual stock change (spec §6.7).
    reason: z.string().trim().min(5, 'Explain why stock is being changed').max(500),
  })
  .refine((v) => v.type !== 'wastage' || Number(v.quantityChange) < 0, {
    path: ['quantityChange'],
    message: 'Wastage must reduce stock',
  });
export type AdjustmentInput = z.infer<typeof adjustmentInputSchema>;

export const transactionQuerySchema = paginationQuerySchema.extend({
  itemId: z.uuid().optional(),
  type: z.enum(INVENTORY_TXN_TYPES).optional(),
  orderId: z.uuid().optional(),
  batchId: z.uuid().optional(),
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
});
export type TransactionQuery = z.infer<typeof transactionQuerySchema>;

export const inventoryListQuerySchema = paginationQuerySchema.extend({
  search: z.string().trim().max(100).optional(),
  materialType: z.enum(MATERIAL_TYPES).optional(),
  lowStock: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  includeInactive: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
});
export type InventoryListQuery = z.infer<typeof inventoryListQuerySchema>;
