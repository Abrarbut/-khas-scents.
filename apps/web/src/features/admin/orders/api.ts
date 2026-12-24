import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { OrderStatus, PaymentMethod, PaymentStatus } from '@khas/shared';
import type { CustomerOrder } from '@/features/orders/types';
import { api } from '@/lib/api';

export interface AdminOrderRow {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  grandTotal: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  city: string;
  createdAt: string;
  itemCount: number;
}

export interface AdminOrder extends Omit<CustomerOrder, 'payment'> {
  userId: string;
  customer: { email: string; fullName: string | null };
  adminNotes: string | null;
  cancelledReason: string | null;
  allowedTransitions: OrderStatus[];
  history: {
    id: string;
    fromStatus: OrderStatus | null;
    toStatus: OrderStatus;
    note: string | null;
    isCustomerVisible: boolean;
    actorEmail: string | null;
    createdAt: string;
  }[];
  payments: {
    id: string;
    status: PaymentStatus;
    amount: string;
    providerRef: string | null;
    proofUrl: string | null;
    verifiedAt: string | null;
  }[];
  reservations: {
    id: string;
    itemId: string;
    itemName: string;
    unit: string;
    quantity: string;
    status: 'active' | 'released' | 'consumed';
  }[];
  batches: {
    id: string;
    batchNumber: string;
    orderItemId: string;
    status: string;
    bottleCount: number;
    startedAt: string | null;
    completedAt: string | null;
  }[];
}

export interface AdminOrderFilters {
  page: number;
  status?: string;
  paymentStatus?: string;
  q?: string;
}

const key = ['admin', 'orders'] as const;

export const useAdminOrders = (f: AdminOrderFilters) =>
  useQuery({
    queryKey: [...key, 'list', f],
    queryFn: () => api.page<AdminOrderRow>('/admin/orders', { query: { ...f, pageSize: 20 } }),
    placeholderData: keepPreviousData,
  });

export const useAdminOrder = (id: string) =>
  useQuery({ queryKey: [...key, id], queryFn: () => api.get<AdminOrder>(`/admin/orders/${id}`) });

function useOrderMutation<T>(id: string, fn: (input: T) => Promise<AdminOrder>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: (order) => {
      qc.setQueryData([...key, id], order);
      void qc.invalidateQueries({ queryKey: [...key, 'list'] });
      void qc.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
      void qc.invalidateQueries({ queryKey: ['admin', 'inventory'] });
      void qc.invalidateQueries({ queryKey: ['admin', 'batches'] });
    },
  });
}

export interface TransitionInput {
  to: OrderStatus;
  note?: string | null;
  customerVisible?: boolean;
  courierName?: string | null;
  trackingNumber?: string | null;
}

export const useTransitionOrder = (id: string) =>
  useOrderMutation(id, (input: TransitionInput) =>
    api.post<AdminOrder>(`/admin/orders/${id}/transition`, input),
  );

export const useUpdateOrderNotes = (id: string) =>
  useOrderMutation(id, (input: { adminNotes: string | null }) =>
    api.patch<AdminOrder>(`/admin/orders/${id}`, input),
  );

export const useUpdatePayment = (id: string) =>
  useOrderMutation(
    id,
    (input: { status: 'paid' | 'failed' | 'refunded' | 'unpaid'; reference?: string | null }) =>
      api.post<AdminOrder>(`/admin/orders/${id}/payment`, input),
  );
