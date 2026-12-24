import { beforeEach, describe, expect, it } from 'vitest';
import { cartCount, clampQuantity, useCartStore, type CartLine } from './cart';

const line = (over: Partial<CartLine> = {}): CartLine => ({
  variantId: 'v1',
  perfumeSlug: 'oud',
  perfumeName: 'Oud',
  variantLabel: 'Medium',
  volumeMl: '50.00',
  unitPrice: '1500.00',
  imageUrl: null,
  quantity: 1,
  minOrderQty: 1,
  maxOrderQty: 5,
  ...over,
});

beforeEach(() => useCartStore.getState().clear());

describe('cart store', () => {
  it('merges quantities for the same variant', () => {
    const { add } = useCartStore.getState();
    add(line());
    add(line({ quantity: 2 }));
    expect(useCartStore.getState().lines).toHaveLength(1);
    expect(useCartStore.getState().lines[0]!.quantity).toBe(3);
  });

  it('respects min and max order quantities', () => {
    const { add, setQuantity } = useCartStore.getState();
    add(line({ quantity: 10 }));
    expect(useCartStore.getState().lines[0]!.quantity).toBe(5);
    setQuantity('v1', 0);
    expect(useCartStore.getState().lines[0]!.quantity).toBe(1);
  });

  it('counts items across lines', () => {
    const { add } = useCartStore.getState();
    add(line({ quantity: 2 }));
    add(line({ variantId: 'v2', quantity: 3 }));
    expect(cartCount(useCartStore.getState().lines)).toBe(5);
  });

  it('clamps invalid input', () => {
    expect(clampQuantity(Number.NaN, 2, null)).toBe(2);
    expect(clampQuantity(2.7, 1, null)).toBe(2);
    expect(clampQuantity(500, 1, null)).toBe(99);
  });
});
