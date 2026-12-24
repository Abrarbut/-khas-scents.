import { z } from 'zod';
import { APP_ROLES } from '../enums/roles.js';
import { phoneSchema } from './common.js';

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === '' ? null : v))
    .nullish();

export const updateProfileSchema = z
  .object({
    fullName: z.string().trim().min(1).max(120).optional(),
    phone: phoneSchema.optional(),
  })
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update');
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

export const addressSchema = z.object({
  label: optionalText(40),
  recipientName: z.string().trim().min(1).max(120),
  phone: phoneSchema,
  line1: z.string().trim().min(3).max(200),
  line2: optionalText(200),
  city: z.string().trim().min(2).max(80),
  postalCode: optionalText(20),
  instructions: optionalText(500),
  isDefault: z.boolean().default(false),
});
export type AddressInput = z.infer<typeof addressSchema>;

export const updateAddressSchema = addressSchema.partial();

export const roleChangeSchema = z.object({
  role: z.enum(APP_ROLES),
});
