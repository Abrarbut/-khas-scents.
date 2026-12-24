import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AppRole } from '@khas/shared';
import { api } from '@/lib/api';

export interface AdminUser {
  id: string;
  email: string;
  fullName: string | null;
  phone: string | null;
  createdAt: string;
  roles: AppRole[];
}

export interface UserFilters {
  page: number;
  search?: string;
  role?: AppRole;
}

const key = ['admin', 'users'] as const;

export const useUsers = (f: UserFilters) =>
  useQuery({
    queryKey: [...key, f],
    queryFn: () => api.page<AdminUser>('/admin/users', { query: { ...f } }),
    placeholderData: keepPreviousData,
  });

export function useRoleChange() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, role, grant }: { id: string; role: AppRole; grant: boolean }) =>
      grant
        ? api.post(`/admin/users/${id}/roles`, { role })
        : api.delete(`/admin/users/${id}/roles/${role}`),
    onSuccess: () => void qc.invalidateQueries({ queryKey: key }),
  });
}
