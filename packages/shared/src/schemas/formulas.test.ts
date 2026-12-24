import { describe, expect, it } from 'vitest';
import { formulaInputSchema, packagingInputSchema } from './formulas.js';

const item = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;

describe('formula schemas', () => {
  const base = {
    name: 'Version 1',
    mode: 'per_bottle',
    referenceOutputQty: '100',
    ingredients: [{ itemId: item(1), quantity: '20', unit: 'ml' }],
  };

  it('accepts a valid formula and defaults the output unit', () => {
    expect(formulaInputSchema.parse(base).referenceOutputUnit).toBe('ml');
  });

  it('rejects duplicate materials and empty formulas', () => {
    expect(
      formulaInputSchema.safeParse({
        ...base,
        ingredients: [...base.ingredients, ...base.ingredients],
      }).success,
    ).toBe(false);
    expect(formulaInputSchema.safeParse({ ...base, ingredients: [] }).success).toBe(false);
  });

  it('rejects zero reference output', () => {
    expect(formulaInputSchema.safeParse({ ...base, referenceOutputQty: '0' }).success).toBe(false);
  });

  it('validates packaging lists', () => {
    expect(
      packagingInputSchema.safeParse({ items: [{ itemId: item(2), quantityPerUnit: '1' }] })
        .success,
    ).toBe(true);
    expect(
      packagingInputSchema.safeParse({
        items: [
          { itemId: item(2), quantityPerUnit: '1' },
          { itemId: item(2), quantityPerUnit: '2' },
        ],
      }).success,
    ).toBe(false);
  });
});
