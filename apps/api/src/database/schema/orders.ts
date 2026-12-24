import { sql } from 'drizzle-orm';
import {
  boolean,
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
import { createdAt, id, moneyCol, qtyCol, timestamps, tsCol } from './_helpers.js';
import { perfumes, perfumeVariants } from './catalog.js';
import {
  couponTypeEnum,
  orderStatusEnum,
  paymentMethodEnum,
  paymentStatusEnum,
  reservationStatusEnum,
} from './enums.js';
import { perfumeFormulas } from './formulas.js';
import { inventoryItems } from './inventory.js';
import { profiles } from './users.js';

export const carts = pgTable('carts', {
  id: id(),
  userId: uuid('user_id')
    .notNull()
    .unique()
    .references(() => profiles.id, { onDelete: 'cascade' }),
  ...timestamps,
});

export const cartItems = pgTable(
  'cart_items',
  {
    id: id(),
    cartId: uuid('cart_id')
      .notNull()
      .references(() => carts.id, { onDelete: 'cascade' }),
    variantId: uuid('variant_id')
      .notNull()
      .references(() => perfumeVariants.id),
    quantity: integer('quantity').notNull(),
    ...timestamps,
  },
  (t) => [
    uniqueIndex('cart_items_variant_uq').on(t.cartId, t.variantId),
    check('cart_items_qty_positive', sql`${t.quantity} > 0`),
  ],
);

export const coupons = pgTable(
  'coupons',
  {
    id: id(),
    code: text('code').notNull(),
    description: text('description'),
    type: couponTypeEnum('type').notNull(),
    value: moneyCol('value').notNull(),
    minOrderTotal: moneyCol('min_order_total'),
    maxDiscount: moneyCol('max_discount'),
    startsAt: tsCol('starts_at'),
    expiresAt: tsCol('expires_at'),
    usageLimit: integer('usage_limit'),
    perUserLimit: integer('per_user_limit'),
    usedCount: integer('used_count').notNull().default(0),
    isActive: boolean('is_active').notNull().default(true),
    ...timestamps,
  },
  (t) => [
    uniqueIndex('coupons_code_uq').on(sql`lower(${t.code})`),
    check('coupons_value_positive', sql`${t.value} > 0`),
    check('coupons_percentage_max', sql`${t.type} <> 'percentage' or ${t.value} <= 100`),
  ],
);

/** Delivery charge rules. `city` null = default rule (D-016). */
export const deliveryRules = pgTable(
  'delivery_rules',
  {
    id: id(),
    city: text('city'),
    charge: moneyCol('charge').notNull(),
    freeAbove: moneyCol('free_above'),
    isActive: boolean('is_active').notNull().default(true),
    ...timestamps,
  },
  (t) => [
    uniqueIndex('delivery_rules_city_uq').on(sql`coalesce(lower(${t.city}), '')`),
    check('delivery_rules_charge_nonneg', sql`${t.charge} >= 0`),
  ],
);

export const orders = pgTable(
  'orders',
  {
    id: id(),
    orderNumber: text('order_number').notNull().unique(),
    userId: uuid('user_id')
      .notNull()
      .references(() => profiles.id),
    status: orderStatusEnum('status').notNull().default('pending'),
    paymentMethod: paymentMethodEnum('payment_method').notNull(),
    paymentStatus: paymentStatusEnum('payment_status').notNull().default('unpaid'),
    subtotal: moneyCol('subtotal').notNull(),
    discountTotal: moneyCol('discount_total').notNull().default('0'),
    deliveryCharge: moneyCol('delivery_charge').notNull().default('0'),
    grandTotal: moneyCol('grand_total').notNull(),
    currency: text('currency').notNull().default('PKR'),
    couponId: uuid('coupon_id').references(() => coupons.id),
    couponCode: text('coupon_code'),
    shipName: text('ship_name').notNull(),
    shipPhone: text('ship_phone').notNull(),
    shipLine1: text('ship_line1').notNull(),
    shipLine2: text('ship_line2'),
    shipCity: text('ship_city').notNull(),
    shipPostalCode: text('ship_postal_code'),
    shipInstructions: text('ship_instructions'),
    customerNotes: text('customer_notes'),
    /** Private – never returned to customers. */
    adminNotes: text('admin_notes'),
    courierName: text('courier_name'),
    trackingNumber: text('tracking_number'),
    idempotencyKey: text('idempotency_key').notNull(),
    cancelledReason: text('cancelled_reason'),
    confirmedAt: tsCol('confirmed_at'),
    deliveredAt: tsCol('delivered_at'),
    cancelledAt: tsCol('cancelled_at'),
    ...timestamps,
  },
  (t) => [
    uniqueIndex('orders_idempotency_uq').on(t.userId, t.idempotencyKey),
    index('orders_user_idx').on(t.userId, t.createdAt),
    index('orders_status_idx').on(t.status, t.createdAt),
    index('orders_created_idx').on(t.createdAt),
    check('orders_totals_nonneg', sql`${t.subtotal} >= 0 and ${t.grandTotal} >= 0`),
  ],
);

/** Immutable line snapshot of what the customer bought and paid. */
export const orderItems = pgTable(
  'order_items',
  {
    id: id(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    perfumeId: uuid('perfume_id')
      .notNull()
      .references(() => perfumes.id),
    variantId: uuid('variant_id')
      .notNull()
      .references(() => perfumeVariants.id),
    perfumeName: text('perfume_name').notNull(),
    variantLabel: text('variant_label').notNull(),
    volumeMl: numeric('volume_ml', { precision: 10, scale: 2 }).notNull(),
    unitPrice: moneyCol('unit_price').notNull(),
    discountPerUnit: moneyCol('discount_per_unit').notNull().default('0'),
    quantity: integer('quantity').notNull(),
    lineTotal: moneyCol('line_total').notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    index('order_items_order_idx').on(t.orderId),
    index('order_items_perfume_idx').on(t.perfumeId),
    check('order_items_qty_positive', sql`${t.quantity} > 0`),
  ],
);

export const orderStatusHistory = pgTable(
  'order_status_history',
  {
    id: id(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    fromStatus: orderStatusEnum('from_status'),
    toStatus: orderStatusEnum('to_status').notNull(),
    actorId: uuid('actor_id').references(() => profiles.id),
    note: text('note'),
    isCustomerVisible: boolean('is_customer_visible').notNull().default(true),
    createdAt: createdAt(),
  },
  (t) => [index('order_status_history_order_idx').on(t.orderId, t.createdAt)],
);

/** Material reservations per order line with the pinned formula (D-009). */
export const orderReservations = pgTable(
  'order_reservations',
  {
    id: id(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id),
    orderItemId: uuid('order_item_id')
      .notNull()
      .references(() => orderItems.id),
    itemId: uuid('item_id')
      .notNull()
      .references(() => inventoryItems.id),
    formulaId: uuid('formula_id').references(() => perfumeFormulas.id),
    quantity: qtyCol('quantity').notNull(),
    status: reservationStatusEnum('status').notNull().default('active'),
    ...timestamps,
  },
  (t) => [
    index('order_reservations_order_idx').on(t.orderId),
    index('order_reservations_item_idx').on(t.itemId, t.status),
    check('order_reservations_qty_positive', sql`${t.quantity} > 0`),
  ],
);

export const payments = pgTable(
  'payments',
  {
    id: id(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id),
    method: paymentMethodEnum('method').notNull(),
    amount: moneyCol('amount').notNull(),
    status: paymentStatusEnum('status').notNull().default('unpaid'),
    provider: text('provider'),
    providerRef: text('provider_ref'),
    proofUrl: text('proof_url'),
    verifiedBy: uuid('verified_by').references(() => profiles.id),
    verifiedAt: tsCol('verified_at'),
    rawPayload: jsonb('raw_payload'),
    ...timestamps,
  },
  (t) => [
    index('payments_order_idx').on(t.orderId),
    uniqueIndex('payments_provider_ref_uq')
      .on(t.provider, t.providerRef)
      .where(sql`${t.providerRef} is not null`),
  ],
);

export const couponRedemptions = pgTable(
  'coupon_redemptions',
  {
    id: id(),
    couponId: uuid('coupon_id')
      .notNull()
      .references(() => coupons.id),
    userId: uuid('user_id')
      .notNull()
      .references(() => profiles.id),
    orderId: uuid('order_id')
      .notNull()
      .unique()
      .references(() => orders.id),
    discountAmount: moneyCol('discount_amount').notNull(),
    createdAt: createdAt(),
  },
  (t) => [index('coupon_redemptions_coupon_user_idx').on(t.couponId, t.userId)],
);
