import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { PublicSettings } from '@/features/settings/useSettings';
import { api } from '@/lib/api';

export type StoreSettings = PublicSettings & { 'orders.maxPendingCodPerCustomer': number };

export interface Coupon {
  id: string;
  code: string;
  description: string | null;
  type: 'percentage' | 'fixed';
  value: string;
  minOrderTotal: string | null;
  maxDiscount: string | null;
  startsAt: string | null;
  expiresAt: string | null;
  usageLimit: number | null;
  perUserLimit: number | null;
  usedCount: number;
  isActive: boolean;
}

export interface DeliveryRule {
  id: string;
  city: string | null;
  charge: string;
  freeAbove: string | null;
  isActive: boolean;
}

const key = ['admin', 'settings'] as const;

export const useStoreSettings = () =>
  useQuery({ queryKey: [...key, 'all'], queryFn: () => api.get<StoreSettings>('/admin/settings') });

export const useCoupons = () =>
  useQuery({ queryKey: [...key, 'coupons'], queryFn: () => api.get<Coupon[]>('/admin/coupons') });

export const useDeliveryRules = () =>
  useQuery({
    queryKey: [...key, 'delivery'],
    queryFn: () => api.get<DeliveryRule[]>('/admin/delivery-rules'),
  });

function useSettingsMutation<T>(fn: (input: T) => Promise<unknown>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: key });
      void qc.invalidateQueries({ queryKey: ['settings', 'public'] });
    },
  });
}

export const useSaveSettings = () =>
  useSettingsMutation((input: Partial<StoreSettings>) => api.patch('/admin/settings', input));

export type CouponInput = Omit<Coupon, 'id' | 'usedCount'>;

export const useSaveCoupon = () =>
  useSettingsMutation(({ id, ...input }: CouponInput & { id?: string }) =>
    id ? api.put(`/admin/coupons/${id}`, input) : api.post('/admin/coupons', input),
  );

export const useDeleteCoupon = () =>
  useSettingsMutation((id: string) => api.delete(`/admin/coupons/${id}`));

export const useSaveDeliveryRule = () =>
  useSettingsMutation(({ id, ...input }: Omit<DeliveryRule, 'id'> & { id?: string }) =>
    id ? api.put(`/admin/delivery-rules/${id}`, input) : api.post('/admin/delivery-rules', input),
  );

export const useDeleteDeliveryRule = () =>
  useSettingsMutation((id: string) => api.delete(`/admin/delivery-rules/${id}`));

export interface AdminTestimonial {
  id: string;
  authorName: string;
  quote: string;
  rating: number | null;
  sortOrder: number;
  isActive: boolean;
}

export const useAdminTestimonials = () =>
  useQuery({
    queryKey: [...key, 'testimonials'],
    queryFn: () => api.get<AdminTestimonial[]>('/admin/testimonials'),
  });

export const useSaveTestimonial = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...input }: Omit<AdminTestimonial, 'id'> & { id?: string }) =>
      id ? api.put(`/admin/testimonials/${id}`, input) : api.post('/admin/testimonials', input),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: key });
      void qc.invalidateQueries({ queryKey: ['testimonials'] });
    },
  });
};

export const useDeleteTestimonial = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/admin/testimonials/${id}`),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: key });
      void qc.invalidateQueries({ queryKey: ['testimonials'] });
    },
  });
};
