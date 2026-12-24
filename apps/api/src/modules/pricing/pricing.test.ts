import { describe, expect, it } from 'vitest';
import { discountPercent, effectiveUnitPrice, lineTotal, unitDiscount } from './pricing.js';

describe('pricing', () => {
  it('uses list price when there is no discount', () => {
    expect(effectiveUnitPrice({ price: '1500', discountPrice: null })).toBe('1500.00');
    expect(unitDiscount({ price: '1500', discountPrice: null })).toBe('0.00');
  });

  it('uses the discounted price when lower', () => {
    const v = { price: '1500.00', discountPrice: '1200.00' };
    expect(effectiveUnitPrice(v)).toBe('1200.00');
    expect(unitDiscount(v)).toBe('300.00');
    expect(discountPercent(v)).toBe(20);
  });

  it('ignores an invalid discount above list price', () => {
    expect(effectiveUnitPrice({ price: '1000', discountPrice: '1100' })).toBe('1000.00');
    expect(discountPercent({ price: '1000', discountPrice: '1100' })).toBeNull();
  });

  it('computes line totals exactly (3 × 50ml at Rs 1,499.99)', () => {
    expect(lineTotal({ price: '1499.99', discountPrice: null }, 3)).toBe('4499.97');
  });
});
