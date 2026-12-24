import { GENDERS } from '@khas/shared';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { formatMl } from '@/lib/format';
import { useCategories, useSizes, type CatalogFilters as Filters } from './api';

interface Props {
  filters: Filters;
  update: (patch: Partial<Record<keyof Filters, string | boolean | undefined>>) => void;
  clear: () => void;
}

const label = 'block text-[11px] uppercase tracking-[0.18em] text-charcoal-700 mb-1.5';
const genderLabels = { men: "Men's", women: "Women's", unisex: 'Unisex' } as const;

export function CatalogFilters({ filters, update, clear }: Props) {
  const categories = useCategories();
  const sizes = useSizes();
  return (
    <form
      role="search"
      aria-label="Filter perfumes"
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        update({
          q: String(data.get('q') ?? '').trim() || undefined,
          minPrice: String(data.get('minPrice') ?? '') || undefined,
          maxPrice: String(data.get('maxPrice') ?? '') || undefined,
        });
      }}
    >
      <div>
        <label htmlFor="filter-q" className={label}>
          Search
        </label>
        <Input
          id="filter-q"
          name="q"
          type="search"
          placeholder="Name or note, e.g. oud"
          defaultValue={filters.q}
        />
      </div>
      <div>
        <label htmlFor="filter-category" className={label}>
          Category
        </label>
        <Select
          id="filter-category"
          value={filters.category ?? ''}
          onChange={(e) => update({ category: e.target.value || undefined })}
        >
          <option value="">All categories</option>
          {categories.data?.map((c) => (
            <option key={c.id} value={c.slug}>
              {c.name}
            </option>
          ))}
        </Select>
      </div>
      <div>
        <label htmlFor="filter-gender" className={label}>
          For
        </label>
        <Select
          id="filter-gender"
          value={filters.gender ?? ''}
          onChange={(e) => update({ gender: e.target.value || undefined })}
        >
          <option value="">Everyone</option>
          {GENDERS.map((g) => (
            <option key={g} value={g}>
              {genderLabels[g]}
            </option>
          ))}
        </Select>
      </div>
      <div>
        <label htmlFor="filter-size" className={label}>
          Size
        </label>
        <Select
          id="filter-size"
          value={filters.sizeMl ?? ''}
          onChange={(e) => update({ sizeMl: e.target.value || undefined })}
        >
          <option value="">Any size</option>
          {sizes.data?.map((s) => (
            <option key={s} value={Number(s)}>
              {formatMl(s)}
            </option>
          ))}
        </Select>
      </div>
      <fieldset>
        <legend className={label}>Price (Rs.)</legend>
        <div className="flex gap-2">
          <Input
            name="minPrice"
            inputMode="numeric"
            placeholder="Min"
            aria-label="Minimum price"
            defaultValue={filters.minPrice}
          />
          <Input
            name="maxPrice"
            inputMode="numeric"
            placeholder="Max"
            aria-label="Maximum price"
            defaultValue={filters.maxPrice}
          />
        </div>
      </fieldset>
      <div className="space-y-2 text-sm">
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            className="accent-gold-600"
            checked={!!filters.featured}
            onChange={(e) => update({ featured: e.target.checked })}
          />
          Featured only
        </label>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            className="accent-gold-600"
            checked={!!filters.newArrival}
            onChange={(e) => update({ newArrival: e.target.checked })}
          />
          New arrivals
        </label>
      </div>
      <div className="flex gap-2">
        <Button type="submit" size="sm">
          Apply
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={clear}>
          Clear all
        </Button>
      </div>
    </form>
  );
}
