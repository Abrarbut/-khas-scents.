import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ExpenseInput } from '@khas/shared';
import { api } from '@/lib/api';

export interface Expense {
  id: string;
  category: string;
  description: string | null;
  amount: string;
  incurredOn: string;
  createdAt: string;
}

export interface ExpenseFilters {
  page: number;
  from?: string;
  to?: string;
  category?: string;
}

interface ExpenseSummary {
  total: string;
  byCategory: { category: string; total: string }[];
}

const key = ['admin', 'expenses'] as const;

export const useExpenses = (f: ExpenseFilters) =>
  useQuery({
    queryKey: [...key, f],
    queryFn: async () => {
      const res = await api.page<Expense>('/admin/expenses', { query: { ...f, pageSize: 50 } });
      return { ...res, summary: (res.meta as unknown as { summary: ExpenseSummary }).summary };
    },
    placeholderData: keepPreviousData,
  });

function useExpenseMutation<T>(fn: (input: T) => Promise<unknown>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: key });
      void qc.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
    },
  });
}

export const useSaveExpense = () =>
  useExpenseMutation(({ id, ...input }: ExpenseInput & { id?: string }) =>
    id ? api.put(`/admin/expenses/${id}`, input) : api.post('/admin/expenses', input),
  );

export const useDeleteExpense = () =>
  useExpenseMutation((id: string) => api.delete(`/admin/expenses/${id}`));
