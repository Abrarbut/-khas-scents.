import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AddressInput, UpdateProfileInput } from '@khas/shared';
import { api } from '@/lib/api';
import { meQueryKey } from '@/features/auth/AuthProvider';
import type { Me } from '@/features/auth/types';

export interface Address extends AddressInput {
  id: string;
  createdAt: string;
}

const addressesKey = ['me', 'addresses'] as const;

export const useAddresses = () =>
  useQuery({ queryKey: addressesKey, queryFn: () => api.get<Address[]>('/me/addresses') });

export function useUpdateProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateProfileInput) => api.patch<Me>('/me', input),
    onSuccess: () => qc.invalidateQueries({ queryKey: meQueryKey }),
  });
}

export function useSaveAddress() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...input }: AddressInput & { id?: string }) =>
      id
        ? api.patch<Address>(`/me/addresses/${id}`, input)
        : api.post<Address>('/me/addresses', input),
    onSuccess: () => qc.invalidateQueries({ queryKey: addressesKey }),
  });
}

export function useDeleteAddress() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/me/addresses/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: addressesKey }),
  });
}
