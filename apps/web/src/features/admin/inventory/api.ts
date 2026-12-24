import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { InventoryTxnType, MaterialType, Unit } from '@khas/shared';
import { api } from '@/lib/api';

export interface InventoryItem {
  id: string;
  sku: string;
  name: string;
  description: string | null;
  materialType: MaterialType;
  unit: Unit;
  physicalQty: string;
  reservedQty: string;
  availableQty: string;
  minStockThreshold: string;
  isLowStock: boolean;
  expiryDate: string | null;
  isActive: boolean;
  version: number;
  avgUnitCost?: string;
}

export interface LedgerRow {
  id: string;
  itemId: string;
  itemName: string;
  sku: string;
  type: InventoryTxnType;
  qtyBefore: string;
  qtyChange: string;
  qtyAfter: string;
  reservedChange: string;
  unit: Unit;
  reason: string | null;
  orderId: string | null;
  batchId: string | null;
  actorEmail: string | null;
  createdAt: string;
  unitCost?: string;
}

export interface Supplier {
  id: string;
  name: string;
  isActive: boolean;
}

const key = ['admin', 'inventory'] as const;

export const useInventory = (q: {
  page: number;
  search?: string;
  lowStock?: boolean;
  materialType?: string;
}) =>
  useQuery({
    queryKey: [...key, 'items', q],
    queryFn: () =>
      api.page<InventoryItem>('/admin/inventory-items', {
        query: { ...q, lowStock: q.lowStock ? 'true' : undefined, pageSize: 50 },
      }),
    placeholderData: keepPreviousData,
  });

export const useLedger = (q: { page: number; itemId?: string; type?: string }) =>
  useQuery({
    queryKey: [...key, 'ledger', q],
    queryFn: () =>
      api.page<LedgerRow>('/admin/inventory/transactions', { query: { ...q, pageSize: 50 } }),
    placeholderData: keepPreviousData,
  });

export const useSuppliers = () =>
  useQuery({
    queryKey: [...key, 'suppliers'],
    queryFn: () => api.get<Supplier[]>('/admin/suppliers'),
  });

function useInventoryMutation<T, R = unknown>(fn: (input: T) => Promise<R>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: key });
      void qc.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
    },
  });
}

export interface NewItemInput {
  sku: string;
  name: string;
  materialType: MaterialType;
  unit: Unit;
  minStockThreshold: string;
  expiryDate?: string | null;
}

export const useCreateItem = () =>
  useInventoryMutation((input: NewItemInput) =>
    api.post<InventoryItem>('/admin/inventory-items', input),
  );

export const useCreateSupplier = () =>
  useInventoryMutation((input: { name: string; phone?: string }) =>
    api.post<Supplier>('/admin/suppliers', input),
  );

export interface PurchaseInput {
  supplierId?: string | null;
  reference?: string | null;
  purchaseDate: string;
  items: { itemId: string; quantity: string; unit: Unit; unitCost: string }[];
}

export const useRecordPurchase = () =>
  useInventoryMutation((input: PurchaseInput) => api.post('/admin/purchases', input));

export interface AdjustmentInput {
  itemId: string;
  type: 'adjustment' | 'correction' | 'wastage';
  quantityChange: string;
  reason: string;
}

export const useAdjustStock = () =>
  useInventoryMutation((input: AdjustmentInput) =>
    api.post<InventoryItem>('/admin/inventory/adjustments', input),
  );
