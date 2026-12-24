import { z } from 'zod';
import { PAYMENT_METHODS } from '@khas/shared';

const text = (max: number) => z.string().trim().max(max);
const optionalUrl = z.union([z.literal(''), z.url({ protocol: /^https?$/ }).max(300)]);

/**
 * Whitelist of editable business settings and their validation. Keys not
 * listed here cannot be written, so settings can never toggle security or
 * inventory rules (spec §16).
 */
export const SETTINGS_SCHEMAS = {
  currency: z.enum(['PKR']),
  'store.name': text(80).min(1),
  'contact.phone': text(30),
  'contact.whatsapp': z
    .string()
    .trim()
    .regex(/^$|^\+?[0-9]{10,15}$/, 'Digits only, with country code e.g. 923001234567'),
  'contact.email': z.union([z.literal(''), z.email()]),
  'contact.address': text(300),
  'social.instagram': optionalUrl,
  'social.facebook': optionalUrl,
  'social.tiktok': optionalUrl,
  'payments.enabled': z.array(z.enum(PAYMENT_METHODS)).min(1),
  'payments.bankDetails': z.object({
    bankName: text(80),
    accountTitle: text(120),
    accountNumber: text(40),
    iban: text(40),
  }),
  'orders.maxPendingCodPerCustomer': z.number().int().min(1).max(50),
} as const;

export type SettingKey = keyof typeof SETTINGS_SCHEMAS;
export type Settings = { [K in SettingKey]: z.infer<(typeof SETTINGS_SCHEMAS)[K]> };

/** Keys safe to expose to anonymous visitors. */
export const PUBLIC_SETTING_KEYS: SettingKey[] = [
  'currency',
  'store.name',
  'contact.phone',
  'contact.whatsapp',
  'contact.email',
  'contact.address',
  'social.instagram',
  'social.facebook',
  'social.tiktok',
  'payments.enabled',
  // Business account details customers need to pay by bank transfer.
  'payments.bankDetails',
];
