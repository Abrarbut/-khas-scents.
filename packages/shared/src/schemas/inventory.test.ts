import { describe, expect, it } from 'vitest';
import {
  adjustmentInputSchema,
  inventoryItemUpdateSchema,
  purchaseInputSchema,
} from './inventory.js';

describe('inventory schemas', () => {
  it('requires a reason for manual adjustments', () => {
    const base = { itemId: '00000000-0000-4000-8000-000000000000', quantityChange: '-2.5' };
    expect(adjustmentInputSchema.safeParse(base).success).toBe(false);
    expect(
      adjustmentInputSchema.safeParse({ ...base, reason: 'Spilled while decanting' }).success,
    ).toBe(true);
  });

  it('requires wastage to be a reduction', () => {
    const r = adjustmentInputSchema.safeParse({
      itemId: '00000000-0000-4000-8000-000000000000',
      type: 'wastage',
      quantityChange: '5',
      reason: 'Bottle broke',
    });
    expect(r.success).toBe(false);
  });

  it('does not allow editing stock or unit directly', () => {
    const parsed = inventoryItemUpdateSchema.parse({
      name: 'Oud oil',
      version: 1,
      physicalQty: '999',
      unit: 'kg',
    } as never);
    expect(parsed).not.toHaveProperty('physicalQty');
    expect(parsed).not.toHaveProperty('unit');
  });

  it('validates purchase lines', () => {
    const ok = purchaseInputSchema.safeParse({
      purchaseDate: '2026-12-20',
      items: [
        {
          itemId: '00000000-0000-4000-8000-000000000000',
          quantity: '1.5',
          unit: 'l',
          unitCost: '4200.5',
        },
      ],
    });
    expect(ok.success).toBe(true);
    const zero = purchaseInputSchema.safeParse({
      purchaseDate: '2026-12-20',
      items: [
        { itemId: '00000000-0000-4000-8000-000000000000', quantity: '0', unit: 'l', unitCost: '1' },
      ],
    });
    expect(zero.success).toBe(false);
  });
});
