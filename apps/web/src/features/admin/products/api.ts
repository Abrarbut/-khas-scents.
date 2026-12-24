import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Unit } from '@khas/shared';
import { api } from '@/lib/api';

export interface AdminVariant {
  id: string;
  perfumeId: string;
  volumeMl: string;
  label: string;
  price: string;
  discountPrice: string | null;
  isActive: boolean;
  minOrderQty: number;
  maxOrderQty: number | null;
  sortOrder: number;
  version: number;
}

export interface AdminImage {
  id: string;
  url: string;
  altText: string | null;
  isPrimary: boolean;
  sortOrder: number;
}

export interface AdminPerfume {
  id: string;
  name: string;
  slug: string;
  shortDescription: string | null;
  description: string | null;
  fragranceFamily: string | null;
  topNotes: string[];
  middleNotes: string[];
  baseNotes: string[];
  occasion: string | null;
  gender: 'men' | 'women' | 'unisex' | null;
  longevity: string | null;
  projection: string | null;
  isActive: boolean;
  isFeatured: boolean;
  isNewArrival: boolean;
  archivedAt: string | null;
  version: number;
  updatedAt: string;
  variants: AdminVariant[];
  images: AdminImage[];
  categoryIds: string[];
}

export interface AdminPerfumeRow extends Omit<AdminPerfume, 'variants' | 'images' | 'categoryIds'> {
  variantCount: number;
  image: string | null;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
}

export interface Formula {
  id: string;
  perfumeId: string;
  versionNumber: number;
  name: string;
  mode: 'per_bottle' | 'per_batch';
  referenceOutputQty: string;
  referenceOutputUnit: 'ml' | 'l';
  status: 'draft' | 'active' | 'inactive' | 'archived';
  notes: string | null;
  version: number;
  updatedAt: string;
}

export interface FormulaDetail extends Formula {
  ingredients: {
    id: string;
    itemId: string;
    itemName: string;
    sku: string;
    quantity: string;
    unit: Unit;
    itemUnit: Unit;
    notes: string | null;
  }[];
}

export interface Capacity {
  formulaId: string | null;
  variants: {
    variantId: string;
    label: string;
    volumeMl: string;
    units: number;
    limitingItem: { id: string; name: string } | null;
  }[];
}

export interface PackagingLine {
  itemId: string;
  quantityPerUnit: string;
  itemName: string;
  sku: string;
  unit: Unit;
}

const key = ['admin', 'products'] as const;

export const useAdminPerfumes = (q: { page: number; search?: string; status?: string }) =>
  useQuery({
    queryKey: [...key, 'list', q],
    queryFn: () => api.page<AdminPerfumeRow>('/admin/perfumes', { query: { ...q, pageSize: 20 } }),
    placeholderData: keepPreviousData,
  });

export const useAdminPerfume = (id: string) =>
  useQuery({
    queryKey: [...key, id],
    queryFn: () => api.get<AdminPerfume>(`/admin/perfumes/${id}`),
  });

export const useCategories = () =>
  useQuery({
    queryKey: [...key, 'categories'],
    queryFn: () => api.get<Category[]>('/admin/categories'),
  });

export const useFormulas = (perfumeId: string, enabled = true) =>
  useQuery({
    queryKey: [...key, perfumeId, 'formulas'],
    queryFn: () => api.get<Formula[]>(`/admin/perfumes/${perfumeId}/formulas`),
    enabled,
  });

export const useFormula = (id: string | null) =>
  useQuery({
    queryKey: [...key, 'formula', id],
    queryFn: () => api.get<FormulaDetail>(`/admin/formulas/${id}`),
    enabled: !!id,
  });

export const useCapacity = (perfumeId: string, enabled = true) =>
  useQuery({
    queryKey: [...key, perfumeId, 'capacity'],
    queryFn: () => api.get<Capacity>(`/admin/perfumes/${perfumeId}/capacity`),
    enabled,
  });

export const usePackaging = (variantId: string | null) =>
  useQuery({
    queryKey: [...key, 'packaging', variantId],
    queryFn: () => api.get<PackagingLine[]>(`/admin/variants/${variantId}/packaging`),
    enabled: !!variantId,
  });

/** Every catalogue write refreshes the whole products cache: simple and always consistent. */
export function useProductMutation<T, R = unknown>(fn: (input: T) => Promise<R>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: key });
      void qc.invalidateQueries({ queryKey: ['perfumes'] });
    },
  });
}

export type PerfumeFields = Partial<
  Omit<AdminPerfume, 'id' | 'slug' | 'variants' | 'images' | 'archivedAt' | 'version' | 'updatedAt'>
>;

export const useCreatePerfume = () =>
  useProductMutation((input: PerfumeFields & { name: string }) =>
    api.post<AdminPerfume>('/admin/perfumes', input),
  );

export const useUpdatePerfume = (id: string) =>
  useProductMutation((input: PerfumeFields & { version: number }) =>
    api.patch<AdminPerfume>(`/admin/perfumes/${id}`, input),
  );

export const useArchivePerfume = (id: string) =>
  useProductMutation((archived: boolean) =>
    api.post(`/admin/perfumes/${id}/${archived ? 'archive' : 'restore'}`),
  );

export type VariantFields = Partial<Omit<AdminVariant, 'id' | 'perfumeId' | 'version'>>;

export const useCreateVariant = (perfumeId: string) =>
  useProductMutation((input: VariantFields) =>
    api.post(`/admin/perfumes/${perfumeId}/variants`, input),
  );

export const useUpdateVariant = () =>
  useProductMutation(({ id, ...input }: VariantFields & { id: string; version: number }) =>
    api.patch(`/admin/variants/${id}`, input),
  );

export const useArchiveVariant = () =>
  useProductMutation((id: string) => api.delete(`/admin/variants/${id}`));

export const useAddImage = (perfumeId: string) =>
  useProductMutation((input: { url: string; altText?: string | null; isPrimary?: boolean }) =>
    api.post(`/admin/perfumes/${perfumeId}/images`, input),
  );

export const useUploadImage = (perfumeId: string) =>
  useProductMutation(({ file, alt }: { file: File; alt: string }) =>
    api.upload(`/admin/perfumes/${perfumeId}/images/upload`, file, { query: { alt } }),
  );

export const useDeleteImage = () =>
  useProductMutation((id: string) => api.delete(`/admin/images/${id}`));

export interface FormulaInput {
  name: string;
  mode: 'per_bottle' | 'per_batch';
  referenceOutputQty: string;
  referenceOutputUnit: 'ml' | 'l';
  notes?: string | null;
  ingredients: { itemId: string; quantity: string; unit: Unit }[];
}

export const useSaveFormula = (perfumeId: string) =>
  useProductMutation(
    ({ id, version, ...input }: FormulaInput & { id?: string; version?: number }) =>
      id
        ? api.put<FormulaDetail>(`/admin/formulas/${id}`, { ...input, version })
        : api.post<FormulaDetail>(`/admin/perfumes/${perfumeId}/formulas`, input),
  );

export const useFormulaAction = () =>
  useProductMutation(
    ({ id, action }: { id: string; action: 'activate' | 'duplicate' | 'archive' }) =>
      api.post<FormulaDetail>(`/admin/formulas/${id}/${action}`),
  );

export const useSavePackaging = () =>
  useProductMutation(
    ({
      variantId,
      items,
    }: {
      variantId: string;
      items: { itemId: string; quantityPerUnit: string }[];
    }) => api.put(`/admin/variants/${variantId}/packaging`, { items }),
  );
