import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { CatalogSort } from '@khas/shared';
import { api } from '@/lib/api';
import type { Category, PerfumeDetail, PerfumeSummary } from './types';

export interface CatalogFilters {
  page?: number;
  pageSize?: number;
  q?: string;
  category?: string;
  gender?: string;
  minPrice?: string;
  maxPrice?: string;
  sizeMl?: string;
  featured?: boolean;
  newArrival?: boolean;
  sort?: CatalogSort;
}

export const usePerfumes = (filters: CatalogFilters) =>
  useQuery({
    queryKey: ['perfumes', filters],
    queryFn: ({ signal }) =>
      api.page<PerfumeSummary>(filters.q ? '/search' : '/perfumes', {
        query: { ...filters },
        signal,
      }),
    placeholderData: keepPreviousData,
  });

export const usePerfume = (slug: string) =>
  useQuery({
    queryKey: ['perfume', slug],
    queryFn: () => api.get<PerfumeDetail>(`/perfumes/${slug}`),
  });

export const useRelatedPerfumes = (slug: string) =>
  useQuery({
    queryKey: ['perfume', slug, 'related'],
    queryFn: () => api.get<PerfumeSummary[]>(`/perfumes/${slug}/related`),
  });

export const useCategories = () =>
  useQuery({
    queryKey: ['categories'],
    queryFn: () => api.get<Category[]>('/categories'),
    staleTime: 5 * 60_000,
  });

export const useSizes = () =>
  useQuery({
    queryKey: ['sizes'],
    queryFn: () => api.get<string[]>('/sizes'),
    staleTime: 5 * 60_000,
  });
