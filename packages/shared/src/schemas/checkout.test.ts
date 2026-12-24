import { describe, expect, it } from 'vitest';
import { checkoutSchema, couponInputSchema } from './checkout.js';

const address = {
  recipientName: 'A',
  phone: '0300-1234567',
  line1: 'House 1, St 2',
  city: 'Lahore',
};

describe('checkoutSchema', () => {
  it('requires exactly one of addressId or address', () => {
    expect(checkoutSchema.safeParse({ paymentMethod: 'cod' }).success).toBe(false);
    expect(checkoutSchema.safeParse({ paymentMethod: 'cod', address }).success).toBe(true);
    expect(
      checkoutSchema.safeParse({
        paymentMethod: 'cod',
        address,
        addressId: '00000000-0000-4000-8000-000000000000',
      }).success,
    ).toBe(false);
  });

  it('requires a phone number in the address', () => {
    expect(
      checkoutSchema.safeParse({ paymentMethod: 'cod', address: { ...address, phone: '' } })
        .success,
    ).toBe(false);
  });

  it('normalises coupon codes and rejects unknown payment methods', () => {
    expect(
      checkoutSchema.parse({ paymentMethod: 'cod', address, couponCode: ' eid20 ' }).couponCode,
    ).toBe('EID20');
    expect(checkoutSchema.safeParse({ paymentMethod: 'card', address }).success).toBe(false);
  });

  it('ignores client-sent prices', () => {
    const parsed = checkoutSchema.parse({
      paymentMethod: 'cod',
      address,
      grandTotal: '1',
    } as never);
    expect(parsed).not.toHaveProperty('grandTotal');
  });
});

describe('couponInputSchema', () => {
  it('caps percentages at 100 and requires expiry after start', () => {
    expect(
      couponInputSchema.safeParse({ code: 'X1', type: 'percentage', value: '150' }).success,
    ).toBe(false);
    expect(
      couponInputSchema.safeParse({
        code: 'X1',
        type: 'fixed',
        value: '100',
        startsAt: '2027-01-02',
        expiresAt: '2027-01-01',
      }).success,
    ).toBe(false);
  });
});
