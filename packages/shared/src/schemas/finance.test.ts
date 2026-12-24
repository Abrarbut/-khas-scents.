import { describe, expect, it } from 'vitest';
import { expenseInputSchema, expenseQuerySchema } from './finance.js';

describe('expense schemas', () => {
  it('accepts a valid expense and rejects zero or bad dates', () => {
    expect(
      expenseInputSchema.parse({ category: 'Rent', amount: '25000', incurredOn: '2026-12-01' }),
    ).toMatchObject({
      amount: '25000',
    });
    expect(
      expenseInputSchema.safeParse({ category: 'Rent', amount: '0', incurredOn: '2026-12-01' })
        .success,
    ).toBe(false);
    expect(
      expenseInputSchema.safeParse({ category: 'Rent', amount: '10', incurredOn: '01/12/2026' })
        .success,
    ).toBe(false);
  });

  it('rejects reversed periods', () => {
    expect(expenseQuerySchema.safeParse({ from: '2026-12-10', to: '2026-12-01' }).success).toBe(
      false,
    );
    expect(expenseQuerySchema.parse({}).page).toBe(1);
  });
});
