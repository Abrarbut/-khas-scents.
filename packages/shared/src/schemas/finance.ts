import { z } from 'zod';
import { moneySchema, paginationQuerySchema } from './common.js';

/**
 * Suggested expense categories. Free text is allowed too, because the
 * owner's real cost headings are not known yet.
 */
export const EXPENSE_CATEGORIES = [
  'Rent',
  'Salaries',
  'Utilities',
  'Marketing',
  'Delivery',
  'Equipment',
  'Fees',
  'Other',
] as const;

export const expenseInputSchema = z.object({
  category: z.string().trim().min(2).max(60),
  description: z.string().trim().max(500).nullish(),
  amount: moneySchema.refine((v) => Number(v) > 0, 'Amount must be more than zero'),
  incurredOn: z.iso.date(),
});
export type ExpenseInput = z.infer<typeof expenseInputSchema>;

export const expenseQuerySchema = paginationQuerySchema
  .extend({
    from: z.iso.date().optional(),
    to: z.iso.date().optional(),
    category: z.string().trim().max(60).optional(),
  })
  .refine((q) => !q.from || !q.to || q.from <= q.to, {
    message: 'from must be on or before to',
    path: ['from'],
  });
export type ExpenseQuery = z.infer<typeof expenseQuerySchema>;
