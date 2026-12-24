import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import type { CustomerOrder } from '@/features/orders/types';
import type { CartLine } from '@/stores/cart';
import type { PlaceOrderInput, Quote, ServerCartLine } from './types';

/** Mirrors the browser cart to the server cart and returns live prices and issues. */
export function useSyncCart() {
  return useMutation({
    mutationFn: (lines: CartLine[]) =>
      api.put<ServerCartLine[]>('/cart', {
        items: lines.map((l) => ({ variantId: l.variantId, quantity: l.quantity })),
      }),
  });
}

export function useQuote() {
  return useMutation({
    mutationFn: (input: { couponCode?: string | null; city?: string | null }) =>
      api.post<Quote>('/cart/quote', {
        couponCode: input.couponCode || undefined,
        city: input.city || undefined,
      }),
  });
}

/**
 * Places the order. The idempotency key is created once per checkout
 * attempt, so a retried request (double click, flaky network) never
 * creates a second order.
 */
export function usePlaceOrder(idempotencyKey: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: PlaceOrderInput) =>
      api.post<CustomerOrder>('/orders', input, { headers: { 'Idempotency-Key': idempotencyKey } }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['orders'] });
      void qc.invalidateQueries({ queryKey: ['me'] });
    },
  });
}
