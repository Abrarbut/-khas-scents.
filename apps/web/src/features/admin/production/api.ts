import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

export type BatchStatus = 'planned' | 'in_production' | 'quality_check' | 'completed' | 'cancelled';

export interface BatchRow {
  id: string;
  batchNumber: string;
  orderId: string;
  orderNumber: string;
  perfumeName: string;
  bottleCount: number;
  bottleVolumeMl: string;
  status: BatchStatus;
  startedAt: string | null;
  completedAt: string | null;
  createdAt: string;
}

export interface BatchDetail extends Omit<BatchRow, 'orderNumber' | 'perfumeName'> {
  finishedQtyMl: string;
  notes: string | null;
  formulaSnapshot: {
    versionNumber: number;
    referenceOutputQty: string;
    referenceOutputUnit: string;
    lines: { itemId: string; itemName: string; quantity: string; unit: string }[];
    packaging: { itemId: string; itemName: string; quantityPerUnit: string; unit: string }[];
  } | null;
  materials: {
    id: string;
    itemId: string;
    itemName: string;
    sku: string;
    unit: string;
    plannedQty: string;
    issuedQty: string;
    actualQty: string | null;
    unitCost?: string;
    cost?: string;
  }[];
  wastage: {
    id: string;
    itemId: string;
    quantity: string;
    reason: string | null;
    createdAt: string;
  }[];
  qualityChecks: {
    id: string;
    result: 'pass' | 'fail';
    notes: string | null;
    checkedAt: string;
    checkedByEmail: string | null;
  }[];
  materialCost?: string;
}

const key = ['admin', 'batches'] as const;

export const useBatches = (page: number, status?: string) =>
  useQuery({
    queryKey: [...key, 'list', page, status],
    queryFn: () =>
      api.page<BatchRow>('/admin/production-batches', { query: { page, status, pageSize: 20 } }),
    placeholderData: keepPreviousData,
  });

export const useBatch = (id: string) =>
  useQuery({
    queryKey: [...key, id],
    queryFn: () => api.get<BatchDetail>(`/admin/production-batches/${id}`),
  });

function useBatchMutation<T>(id: string, fn: (input: T) => Promise<unknown>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: key });
      void qc.invalidateQueries({ queryKey: ['admin', 'orders'] });
      void qc.invalidateQueries({ queryKey: ['admin', 'inventory'] });
    },
  });
}

export interface FinishInput {
  actuals: { itemId: string; actualQty: string }[];
  wastage: { itemId: string; quantity: string; reason?: string | null }[];
  notes?: string | null;
}

export const useFinishBatch = (id: string) =>
  useBatchMutation(id, (input: FinishInput) =>
    api.post(`/admin/production-batches/${id}/finish`, input),
  );

export const useQualityCheck = (id: string) =>
  useBatchMutation(id, (input: { result: 'pass' | 'fail'; notes?: string | null }) =>
    api.post(`/admin/production-batches/${id}/quality-check`, input),
  );

export const useCloseCancelled = (id: string) =>
  useBatchMutation(
    id,
    (input: { returns: { itemId: string; quantity: string }[]; notes?: string | null }) =>
      api.post(`/admin/production-batches/${id}/close-cancelled`, input),
  );
