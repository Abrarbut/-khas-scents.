import { Alert } from '@/components/ui/Alert';
import { Pagination } from '@/components/ui/Pagination';
import { Select } from '@/components/ui/Select';
import { usePerfumes } from '../api';
import { CatalogFilters } from '../CatalogFilters';
import { ProductGrid, ProductGridSkeleton } from '../ProductGrid';
import { useCatalogParams } from '../useCatalogParams';

const SORT_OPTIONS = [
  ['newest', 'Newest'],
  ['popular', 'Most popular'],
  ['price_asc', 'Price: low to high'],
  ['price_desc', 'Price: high to low'],
  ['name', 'Name'],
] as const;

export function ShopPage() {
  const { filters, update, clear } = useCatalogParams();
  const { data, isLoading, isError, isFetching } = usePerfumes(filters);

  return (
    <div className="mx-auto max-w-7xl px-4 py-12">
      <header className="mb-10 text-center">
        <p className="text-xs uppercase tracking-[0.3em] text-gold-700">The collection</p>
        <h1 className="mt-2 text-5xl">Shop perfumes</h1>
      </header>
      <div className="grid gap-10 lg:grid-cols-[240px_1fr]">
        <aside>
          <CatalogFilters
            key={`${filters.q}-${filters.minPrice}-${filters.maxPrice}`}
            filters={filters}
            update={update}
            clear={clear}
          />
        </aside>
        <section aria-labelledby="results-heading" aria-busy={isFetching}>
          <div className="mb-6 flex items-center justify-between gap-4">
            <h2
              id="results-heading"
              className="font-sans text-sm text-charcoal-700"
              aria-live="polite"
            >
              {data ? `${data.meta.total} ${data.meta.total === 1 ? 'perfume' : 'perfumes'}` : ' '}
            </h2>
            <label className="flex items-center gap-2 text-sm">
              <span className="text-charcoal-700">Sort</span>
              <Select
                className="w-48"
                value={filters.sort ?? 'newest'}
                onChange={(e) =>
                  update({ sort: e.target.value === 'newest' ? undefined : e.target.value })
                }
              >
                {SORT_OPTIONS.map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </Select>
            </label>
          </div>
          {isLoading && <ProductGridSkeleton />}
          {isError && (
            <Alert tone="error">We couldn't load perfumes right now. Please try again.</Alert>
          )}
          {data && data.data.length === 0 && (
            <div className="py-16 text-center">
              <p className="text-lg">No perfumes match these filters.</p>
              <button
                type="button"
                onClick={clear}
                className="mt-3 underline underline-offset-4 hover:text-gold-700"
              >
                Clear filters
              </button>
            </div>
          )}
          {data && data.data.length > 0 && (
            <div className="space-y-12">
              <ProductGrid perfumes={data.data} />
              <Pagination
                page={data.meta.page}
                pageSize={data.meta.pageSize}
                total={data.meta.total}
                onChange={(page) => {
                  update({ page });
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
