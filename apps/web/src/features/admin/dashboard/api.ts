import { useQuery } from '@tanstack/react-query';
import type { OrderStatus } from '@khas/shared';
import { api } from '@/lib/api';

export interface DashboardSummary {
  period: { from: string; to: string };
  orders: {
    count: number;
    cancelled: number;
    byStatus: Partial<Record<OrderStatus, number>>;
    pendingAction: number;
  };
  finance: {
    revenue: string;
    paidRevenue: string;
    discounts: string;
    averageOrderValue: string;
    completedProduction: { revenue: string; materialCost: string; grossMargin: string };
    expenses: string;
    estimatedOperatingProfit: string;
  } | null;
  topPerfumes: { perfumeId: string; name: string; units: number; revenue?: string }[];
  daily: { day: string; orders: number; revenue?: string }[];
  lowStock: {
    id: string;
    name: string;
    sku: string;
    unit: string;
    availableQty: string;
    minStockThreshold: string;
  }[];
  production: { inProduction: number; awaitingQc: number; completedInPeriod: number };
}

export const useDashboard = (from?: string, to?: string) =>
  useQuery({
    queryKey: ['admin', 'dashboard', from, to],
    queryFn: () => api.get<DashboardSummary>('/admin/analytics/summary', { query: { from, to } }),
  });
