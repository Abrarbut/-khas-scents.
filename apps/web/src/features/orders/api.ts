import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import type { CustomerOrder, OrderSummary } from './types';

export const ordersKey = ['orders'] as const;

export const useMyOrders = (page: number) =>
  useQuery({
    queryKey: [...ordersKey, 'list', page],
    queryFn: () => api.page<OrderSummary>('/orders', { query: { page, pageSize: 10 } }),
    placeholderData: keepPreviousData,
  });

export const useMyOrder = (id: string) =>
  useQuery({
    queryKey: [...ordersKey, id],
    queryFn: () => api.get<CustomerOrder>(`/orders/${id}`),
  });

function useOrderMutation<T>(fn: (input: T) => Promise<CustomerOrder>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: (order) => {
      qc.setQueryData([...ordersKey, order.id], order);
      void qc.invalidateQueries({ queryKey: [...ordersKey, 'list'] });
    },
  });
}

export const useCancelOrder = (id: string) =>
  useOrderMutation((reason: string | null) =>
    api.post<CustomerOrder>(`/orders/${id}/cancel`, { reason }),
  );

export const useSubmitPaymentProof = (id: string) =>
  useOrderMutation((input: { reference: string }) =>
    api.post<CustomerOrder>(`/orders/${id}/payment-proof`, input),
  );

export interface ReorderLine {
  variantId: string;
  perfumeSlug: string;
  perfumeName: string;
  variantLabel: string;
  volumeMl: string;
  unitPrice: string;
  imageUrl: string | null;
  quantity: number;
  minOrderQty: number;
  maxOrderQty: number | null;
  available: boolean;
}

export const useReorder = (id: string) =>
  useMutation({ mutationFn: () => api.get<ReorderLine[]>(`/orders/${id}/reorder`) });
