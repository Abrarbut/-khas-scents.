import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

export interface AdminCategory {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  sortOrder: number;
  isActive: boolean;
}

export interface SizePreset {
  id: string;
  volumeMl: string;
  label: string;
  sortOrder: number;
}

const key = ['admin', 'catalog'] as const;

export const useAdminCategories = () =>
  useQuery({
    queryKey: [...key, 'categories'],
    queryFn: () => api.get<AdminCategory[]>('/admin/categories'),
  });

export const useSizePresets = () =>
  useQuery({
    queryKey: [...key, 'size-presets'],
    queryFn: () => api.get<SizePreset[]>('/admin/size-presets'),
  });

function useCatalogMutation<T>(fn: (input: T) => Promise<unknown>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin'] });
      void qc.invalidateQueries({ queryKey: ['categories'] });
    },
  });
}

export const useCreateCategory = () =>
  useCatalogMutation((input: { name: string; description?: string | null; sortOrder?: number }) =>
    api.post('/admin/categories', input),
  );

export const useUpdateCategory = () =>
  useCatalogMutation(({ id, ...input }: Partial<AdminCategory> & { id: string }) =>
    api.patch(`/admin/categories/${id}`, input),
  );

export const useDeleteCategory = () =>
  useCatalogMutation((id: string) => api.delete(`/admin/categories/${id}`));

export const useCreateSizePreset = () =>
  useCatalogMutation((input: { volumeMl: string; label: string; sortOrder?: number }) =>
    api.post('/admin/size-presets', input),
  );

export const useDeleteSizePreset = () =>
  useCatalogMutation((id: string) => api.delete(`/admin/size-presets/${id}`));
