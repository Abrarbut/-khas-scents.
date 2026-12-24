import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router';
import { CATALOG_SORTS, type CatalogSort } from '@khas/shared';
import type { CatalogFilters } from './api';

const KEYS = ['q', 'category', 'gender', 'minPrice', 'maxPrice', 'sizeMl'] as const;

/** Catalogue filters live in the URL so results are shareable and back-button friendly. */
export function useCatalogParams() {
  const [params, setParams] = useSearchParams();

  const filters = useMemo<CatalogFilters>(() => {
    const f: CatalogFilters = { page: Math.max(1, Number(params.get('page')) || 1), pageSize: 12 };
    for (const k of KEYS) {
      const v = params.get(k);
      if (v) f[k] = v;
    }
    const sort = params.get('sort');
    if (sort && (CATALOG_SORTS as readonly string[]).includes(sort)) f.sort = sort as CatalogSort;
    if (params.get('featured') === 'true') f.featured = true;
    if (params.get('newArrival') === 'true') f.newArrival = true;
    return f;
  }, [params]);

  const update = useCallback(
    (patch: Partial<Record<keyof CatalogFilters, string | number | boolean | undefined>>) => {
      setParams((prev) => {
        const next = new URLSearchParams(prev);
        for (const [k, v] of Object.entries(patch)) {
          if (v === undefined || v === '' || v === false) next.delete(k);
          else next.set(k, String(v));
        }
        // Any filter change returns to the first page.
        if (!('page' in patch)) next.delete('page');
        return next;
      });
    },
    [setParams],
  );

  const clear = useCallback(() => setParams(new URLSearchParams()), [setParams]);

  return { filters, update, clear };
}
