import { z } from 'zod';
import { COUPON_TYPES } from '../enums/catalog.js';
import { PAYMENT_METHODS } from '../enums/payments.js';
import { addressSchema } from './account.js';
import { moneySchema } from './common.js';

export const cartItemInputSchema = z.object({
  variantId: z.uuid(),
  quantity: z.number().int().min(1).max(999),
});
export type CartItemInput = z.infer<typeof cartItemInputSchema>;

export const cartQuantitySchema = z.object({ quantity: z.number().int().min(1).max(999) });

/** Guest cart merged into the server cart on sign-in. */
export const cartMergeSchema = z.object({ items: z.array(cartItemInputSchema).max(50) });
export type CartMergeInput = z.infer<typeof cartMergeSchema>;

const couponCode = z
  .string()
  .trim()
  .min(2)
  .max(40)
  .transform((v) => v.toUpperCase());

export const quoteSchema = z.object({
  couponCode: couponCode.nullish(),
  city: z.string().trim().max(80).nullish(),
});
export type QuoteInput = z.infer<typeof quoteSchema>;

/**
 * Checkout uses the server-side cart. The delivery address is either a
 * saved address id or a full address (optionally saved for next time).
 * Prices are never accepted from the client.
 */
export const checkoutSchema = z
  .object({
    addressId: z.uuid().optional(),
    address: addressSchema.omit({ isDefault: true, label: true }).optional(),
    saveAddress: z.boolean().default(false),
    paymentMethod: z.enum(PAYMENT_METHODS),
    couponCode: couponCode.nullish(),
    customerNotes: z.string().trim().max(1000).nullish(),
  })
  .refine((v) => !!v.addressId !== !!v.address, {
    message: 'Provide either a saved address or a new address',
    path: ['address'],
  });
export type CheckoutInput = z.infer<typeof checkoutSchema>;

export const paymentProofSchema = z.object({
  reference: z.string().trim().min(3).max(100),
  proofUrl: z
    .url({ protocol: /^https?$/ })
    .max(1000)
    .nullish(),
});

export const couponInputSchema = z
  .object({
    code: couponCode,
    description: z.string().trim().max(200).nullish(),
    type: z.enum(COUPON_TYPES),
    value: moneySchema,
    minOrderTotal: moneySchema.nullish(),
    maxDiscount: moneySchema.nullish(),
    startsAt: z.coerce.date().nullish(),
    expiresAt: z.coerce.date().nullish(),
    usageLimit: z.number().int().min(1).nullish(),
    perUserLimit: z.number().int().min(1).nullish(),
    isActive: z.boolean().default(true),
  })
  .refine((c) => c.type !== 'percentage' || Number(c.value) <= 100, {
    path: ['value'],
    message: 'Percentage cannot exceed 100',
  })
  .refine((c) => Number(c.value) > 0, { path: ['value'], message: 'Value must be positive' })
  .refine((c) => !c.startsAt || !c.expiresAt || c.expiresAt > c.startsAt, {
    path: ['expiresAt'],
    message: 'Expiry must be after the start date',
  });
export type CouponInput = z.infer<typeof couponInputSchema>;

export const deliveryRuleInputSchema = z.object({
  city: z.string().trim().min(2).max(80).nullish(),
  charge: moneySchema,
  freeAbove: moneySchema.nullish(),
  isActive: z.boolean().default(true),
});
export type DeliveryRuleInput = z.infer<typeof deliveryRuleInputSchema>;
