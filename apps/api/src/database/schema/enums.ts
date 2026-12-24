import { pgEnum } from 'drizzle-orm/pg-core';
import {
  APP_ROLES,
  BATCH_STATUSES,
  COUPON_TYPES,
  FORMULA_MODES,
  FORMULA_STATUSES,
  GENDERS,
  INVENTORY_TXN_TYPES,
  MATERIAL_TYPES,
  ORDER_STATUSES,
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
  RESERVATION_STATUSES,
  UNITS,
} from '@khas/shared';

export const appRoleEnum = pgEnum('app_role', APP_ROLES);
export const genderEnum = pgEnum('gender', GENDERS);
export const materialTypeEnum = pgEnum('material_type', MATERIAL_TYPES);
export const unitEnum = pgEnum('unit', UNITS);
export const inventoryTxnTypeEnum = pgEnum('inventory_txn_type', INVENTORY_TXN_TYPES);
export const formulaModeEnum = pgEnum('formula_mode', FORMULA_MODES);
export const formulaStatusEnum = pgEnum('formula_status', FORMULA_STATUSES);
export const orderStatusEnum = pgEnum('order_status', ORDER_STATUSES);
export const paymentMethodEnum = pgEnum('payment_method', PAYMENT_METHODS);
export const paymentStatusEnum = pgEnum('payment_status', PAYMENT_STATUSES);
export const couponTypeEnum = pgEnum('coupon_type', COUPON_TYPES);
export const batchStatusEnum = pgEnum('batch_status', BATCH_STATUSES);
export const reservationStatusEnum = pgEnum('reservation_status', RESERVATION_STATUSES);
export const qcResultEnum = pgEnum('qc_result', ['pass', 'fail']);
export const notificationChannelEnum = pgEnum('notification_channel', ['email', 'whatsapp', 'sms']);
export const notificationStatusEnum = pgEnum('notification_status', [
  'queued',
  'sent',
  'failed',
  'skipped',
]);
