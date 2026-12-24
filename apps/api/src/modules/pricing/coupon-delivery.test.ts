import { describe, expect, it } from 'vitest';
import { evaluateCoupon, type CouponRule } from './coupon.js';
import { deliveryCharge } from './delivery.js';

const coupon = (over: Partial<CouponRule> = {}): CouponRule => ({
  code: 'EID20',
  type: 'percentage',
  value: '20',
  minOrderTotal: null,
  maxDiscount: null,
  startsAt: null,
  expiresAt: null,
  usageLimit: null,
  perUserLimit: null,
  usedCount: 0,
  isActive: true,
  ...over,
});

describe('evaluateCoupon', () => {
  it('applies percentage discounts', () => {
    expect(evaluateCoupon(coupon(), '2500.00', 0)).toEqual({ ok: true, discount: '500.00' });
  });

  it('caps percentage discounts at maxDiscount', () => {
    expect(evaluateCoupon(coupon({ maxDiscount: '300' }), '2500', 0)).toEqual({
      ok: true,
      discount: '300.00',
    });
  });

  it('never discounts more than the subtotal', () => {
    expect(evaluateCoupon(coupon({ type: 'fixed', value: '1000' }), '400', 0)).toEqual({
      ok: true,
      discount: '400.00',
    });
  });

  it('enforces dates, limits and minimums', () => {
    const now = new Date('2027-01-10T00:00:00Z');
    expect(evaluateCoupon(coupon({ isActive: false }), '100', 0, now)).toMatchObject({
      reason: 'inactive',
    });
    expect(
      evaluateCoupon(coupon({ startsAt: new Date('2027-02-01') }), '100', 0, now),
    ).toMatchObject({ reason: 'not_started' });
    expect(
      evaluateCoupon(coupon({ expiresAt: new Date('2027-01-01') }), '100', 0, now),
    ).toMatchObject({ reason: 'expired' });
    expect(evaluateCoupon(coupon({ usageLimit: 5, usedCount: 5 }), '100', 0, now)).toMatchObject({
      reason: 'usage_limit',
    });
    expect(evaluateCoupon(coupon({ perUserLimit: 1 }), '100', 1, now)).toMatchObject({
      reason: 'user_limit',
    });
    expect(evaluateCoupon(coupon({ minOrderTotal: '2000' }), '1999.99', 0, now)).toMatchObject({
      reason: 'min_total',
    });
  });

  it('rounds percentage discounts to paisa', () => {
    expect(evaluateCoupon(coupon({ value: '15' }), '333.33', 0)).toEqual({
      ok: true,
      discount: '50.00',
    });
  });
});

describe('deliveryCharge', () => {
  const rules = [
    { city: null, charge: '250', freeAbove: '5000', isActive: true },
    { city: 'Lahore', charge: '150', freeAbove: '3000', isActive: true },
    { city: 'Quetta', charge: '400', freeAbove: null, isActive: false },
  ];

  it('uses the city rule case-insensitively', () => {
    expect(deliveryCharge(rules, ' lahore ', '1000')).toBe('150.00');
  });

  it('falls back to the default rule', () => {
    expect(deliveryCharge(rules, 'Karachi', '1000')).toBe('250.00');
    expect(deliveryCharge(rules, 'Quetta', '1000')).toBe('250.00');
  });

  it('applies free-delivery thresholds', () => {
    expect(deliveryCharge(rules, 'Lahore', '3000')).toBe('0.00');
    expect(deliveryCharge(rules, 'Karachi', '4999.99')).toBe('250.00');
    expect(deliveryCharge(rules, 'Karachi', '5000')).toBe('0.00');
  });

  it('is free when no rules are configured', () => {
    expect(deliveryCharge([], 'Lahore', '100')).toBe('0.00');
  });
});
