import { z } from 'zod';
import { ORDER_STATUSES } from '../enums/orders.js';
import { PAYMENT_METHODS, PAYMENT_STATUSES } from '../enums/payments.js';
import { BATCH_STATUSES } from '../enums/production.js';
import { paginationQuerySchema } from './common.js';
import { positiveQtySchema, stockQtySchema } from './inventory.js';

export const ADMIN_ORDER_SORTS = ['newest', 'oldest', 'total_desc'] as const;

export const adminOrderQuerySchema = paginationQuerySchema.extend({
  status: z.enum(ORDER_STATUSES).optional(),
  paymentStatus: z.enum(PAYMENT_STATUSES).optional(),
  paymentMethod: z.enum(PAYMENT_METHODS).optional(),
  /** Order number, customer name, phone or email. */
  q: z.string().trim().max(100).optional(),
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
  sort: z.enum(ADMIN_ORDER_SORTS).default('newest'),
});
export type AdminOrderQuery = z.infer<typeof adminOrderQuerySchema>;

export const orderTransitionSchema = z.object({
  to: z.enum(ORDER_STATUSES),
  note: z.string().trim().max(1000).nullish(),
  /** Internal notes are hidden from the customer timeline. */
  customerVisible: z.boolean().default(true),
  courierName: z.string().trim().min(2).max(80).nullish(),
  trackingNumber: z.string().trim().min(3).max(80).nullish(),
});
export type OrderTransitionInput = z.infer<typeof orderTransitionSchema>;

export const orderAdminUpdateSchema = z
  .object({
    adminNotes: z.string().trim().max(5000).nullish(),
    courierName: z.string().trim().max(80).nullish(),
    trackingNumber: z.string().trim().max(80).nullish(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: 'Nothing to update' });
export type OrderAdminUpdate = z.infer<typeof orderAdminUpdateSchema>;

export const paymentUpdateSchema = z.object({
  status: z.enum(['paid', 'failed', 'refunded', 'unpaid']),
  reference: z.string().trim().max(100).nullish(),
  note: z.string().trim().max(500).nullish(),
});
export type PaymentUpdateInput = z.infer<typeof paymentUpdateSchema>;

export const batchQuerySchema = paginationQuerySchema.extend({
  status: z.enum(BATCH_STATUSES).optional(),
  orderId: z.uuid().optional(),
});
export type BatchQuery = z.infer<typeof batchQuerySchema>;

export const finishBatchSchema = z.object({
  actuals: z
    .array(z.object({ itemId: z.uuid(), actualQty: stockQtySchema }))
    .max(80)
    .default([]),
  wastage: z
    .array(
      z.object({
        itemId: z.uuid(),
        quantity: positiveQtySchema,
        reason: z.string().trim().max(300).nullish(),
      }),
    )
    .max(80)
    .default([]),
  notes: z.string().trim().max(2000).nullish(),
});
export type FinishBatchInput = z.infer<typeof finishBatchSchema>;

export const closeCancelledSchema = z.object({
  returns: z
    .array(z.object({ itemId: z.uuid(), quantity: positiveQtySchema }))
    .max(80)
    .default([]),
  notes: z.string().trim().max(2000).nullish(),
});
export type CloseCancelledInput = z.infer<typeof closeCancelledSchema>;

export const qualityCheckSchema = z
  .object({
    result: z.enum(['pass', 'fail']),
    notes: z.string().trim().max(2000).nullish(),
  })
  .refine((v) => v.result === 'pass' || (v.notes?.length ?? 0) >= 3, {
    path: ['notes'],
    message: 'Describe what failed',
  });
export type QualityCheckInput = z.infer<typeof qualityCheckSchema>;
