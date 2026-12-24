import { z } from 'zod';

/** Decimal money value transported as a string, max 2 decimal places. */
export const moneySchema = z
  .union([z.string(), z.number()])
  .transform((v) => String(v).trim())
  .refine((v) => /^\d{1,10}(\.\d{1,2})?$/.test(v), {
    message: 'Must be a non-negative amount with at most 2 decimal places',
  });

/** Positive decimal quantity, max 4 decimal places. */
export const quantitySchema = z
  .union([z.string(), z.number()])
  .transform((v) => String(v).trim())
  .refine((v) => /^\d{1,10}(\.\d{1,4})?$/.test(v) && Number(v) > 0, {
    message: 'Must be a positive quantity with at most 4 decimal places',
  });

export const uuidSchema = z.uuid();

export const slugSchema = z
  .string()
  .min(1)
  .max(120)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and hyphens');

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});
export type PaginationQuery = z.infer<typeof paginationQuerySchema>;

/** Pakistani-friendly but permissive phone validation (digits, +, spaces, dashes). */
export const phoneSchema = z
  .string()
  .trim()
  .regex(/^\+?[0-9][0-9\s-]{8,18}$/, 'Enter a valid phone number');

/** Absolute http(s) URL only — rejects javascript:, data: and other schemes. */
export const httpUrlSchema = z.url({ protocol: /^https?$/, hostname: z.regexes.domain }).max(1000);
