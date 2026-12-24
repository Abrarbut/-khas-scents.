import { asc, desc, eq, sql } from 'drizzle-orm';
import type { Request } from 'express';
import type { CouponInput, DeliveryRuleInput } from '@khas/shared';
import { db } from '../../database/client.js';
import { coupons, deliveryRules, orders } from '../../database/schema/index.js';
import { ConflictError, NotFoundError } from '../../lib/errors.js';
import { audit } from '../audit/audit.service.js';

const couponValues = (input: CouponInput) => ({
  ...input,
  code: input.code.toUpperCase(),
  description: input.description ?? null,
  minOrderTotal: input.minOrderTotal ?? null,
  maxDiscount: input.maxDiscount ?? null,
  startsAt: input.startsAt ?? null,
  expiresAt: input.expiresAt ?? null,
  usageLimit: input.usageLimit ?? null,
  perUserLimit: input.perUserLimit ?? null,
});

export const listCoupons = () => db().select().from(coupons).orderBy(desc(coupons.createdAt));

export async function createCoupon(req: Request, input: CouponInput) {
  return db().transaction(async (tx) => {
    const [row] = await tx.insert(coupons).values(couponValues(input)).returning();
    await audit(tx, req, {
      action: 'coupon.create',
      entityType: 'coupon',
      entityId: row!.id,
      after: row,
    });
    return row!;
  });
}

export async function updateCoupon(req: Request, id: string, input: CouponInput) {
  return db().transaction(async (tx) => {
    const [before] = await tx.select().from(coupons).where(eq(coupons.id, id)).for('update');
    if (!before) throw new NotFoundError('Coupon');
    // A used code is part of order history: it can be deactivated, not renamed.
    if (before.usedCount > 0 && before.code !== input.code.toUpperCase()) {
      throw new ConflictError('This coupon has been used and its code cannot change');
    }
    if (input.usageLimit != null && input.usageLimit < before.usedCount) {
      throw new ConflictError(`Usage limit cannot be below current uses (${before.usedCount})`);
    }
    const [after] = await tx
      .update(coupons)
      .set(couponValues(input))
      .where(eq(coupons.id, id))
      .returning();
    await audit(tx, req, {
      action: 'coupon.update',
      entityType: 'coupon',
      entityId: id,
      before,
      after,
    });
    return after!;
  });
}

export async function deleteCoupon(req: Request, id: string) {
  return db().transaction(async (tx) => {
    const [before] = await tx.select().from(coupons).where(eq(coupons.id, id)).for('update');
    if (!before) throw new NotFoundError('Coupon');
    const [used] = await tx
      .select({ id: orders.id })
      .from(orders)
      .where(eq(orders.couponId, id))
      .limit(1);
    if (before.usedCount > 0 || used) {
      throw new ConflictError('Coupons used on an order cannot be deleted; deactivate it instead');
    }
    await tx.delete(coupons).where(eq(coupons.id, id));
    await audit(tx, req, { action: 'coupon.delete', entityType: 'coupon', entityId: id, before });
  });
}

export const listDeliveryRules = () =>
  db()
    .select()
    .from(deliveryRules)
    .orderBy(sql`${deliveryRules.city} is not null`, asc(deliveryRules.city));

const ruleValues = (input: DeliveryRuleInput) => ({
  city: input.city ?? null,
  charge: input.charge,
  freeAbove: input.freeAbove ?? null,
  isActive: input.isActive,
});

export async function createDeliveryRule(req: Request, input: DeliveryRuleInput) {
  return db().transaction(async (tx) => {
    const [row] = await tx.insert(deliveryRules).values(ruleValues(input)).returning();
    await audit(tx, req, {
      action: 'delivery_rule.create',
      entityType: 'delivery_rule',
      entityId: row!.id,
      after: row,
    });
    return row!;
  });
}

export async function updateDeliveryRule(req: Request, id: string, input: DeliveryRuleInput) {
  return db().transaction(async (tx) => {
    const [before] = await tx.select().from(deliveryRules).where(eq(deliveryRules.id, id));
    if (!before) throw new NotFoundError('Delivery rule');
    const [after] = await tx
      .update(deliveryRules)
      .set(ruleValues(input))
      .where(eq(deliveryRules.id, id))
      .returning();
    await audit(tx, req, {
      action: 'delivery_rule.update',
      entityType: 'delivery_rule',
      entityId: id,
      before,
      after,
    });
    return after!;
  });
}

export async function deleteDeliveryRule(req: Request, id: string) {
  return db().transaction(async (tx) => {
    const [before] = await tx.delete(deliveryRules).where(eq(deliveryRules.id, id)).returning();
    if (!before) throw new NotFoundError('Delivery rule');
    await audit(tx, req, {
      action: 'delivery_rule.delete',
      entityType: 'delivery_rule',
      entityId: id,
      before,
    });
  });
}
