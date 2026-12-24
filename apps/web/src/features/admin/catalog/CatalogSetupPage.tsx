import { useState } from 'react';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { Spinner } from '@/components/ui/Spinner';
import { ApiClientError } from '@/lib/api';
import { formatMl } from '@/lib/format';
import { AdminPageHeader } from '../AdminLayout';
import {
  useAdminCategories,
  useCreateCategory,
  useCreateSizePreset,
  useDeleteCategory,
  useDeleteSizePreset,
  useSizePresets,
  useUpdateCategory,
} from './api';

const errorText = (e: unknown) =>
  e instanceof ApiClientError ? e.message : 'Something went wrong.';

function CategoriesSection() {
  const { data, isLoading } = useAdminCategories();
  const create = useCreateCategory();
  const update = useUpdateCategory();
  const remove = useDeleteCategory();
  const [name, setName] = useState('');
  const error = create.error ?? update.error ?? remove.error;

  return (
    <section
      aria-labelledby="categories-heading"
      className="space-y-4 border border-beige-300 bg-white p-4"
    >
      <h2 id="categories-heading" className="text-xl">
        Categories
      </h2>
      {isLoading && <Spinner label="Loading categories" />}
      {data && data.length === 0 && <p className="text-sm text-charcoal-700">No categories yet.</p>}
      <ul className="divide-y divide-beige-200 text-sm">
        {data?.map((c) => (
          <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
            <span>
              <span className="font-medium">{c.name}</span>{' '}
              <span className="text-xs text-charcoal-700">/{c.slug}</span>
              {!c.isActive && <span className="text-xs text-charcoal-700"> · hidden</span>}
            </span>
            <span className="space-x-1">
              <Button
                size="sm"
                variant="outline"
                onClick={() => update.mutate({ id: c.id, isActive: !c.isActive })}
              >
                {c.isActive ? 'Hide' : 'Show'}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => remove.mutate(c.id)}>
                Delete
              </Button>
            </span>
          </li>
        ))}
      </ul>
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          create.mutate(
            { name: name.trim(), sortOrder: data?.length ?? 0 },
            { onSuccess: () => setName('') },
          );
        }}
      >
        <Field label="New category">
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Attar" />
        </Field>
        <Button
          type="submit"
          variant="outline"
          disabled={name.trim().length < 2}
          loading={create.isPending}
        >
          Add category
        </Button>
      </form>
      {error && <Alert tone="error">{errorText(error)}</Alert>}
    </section>
  );
}

function SizePresetsSection() {
  const { data, isLoading } = useSizePresets();
  const create = useCreateSizePreset();
  const remove = useDeleteSizePreset();
  const [v, setV] = useState({ volumeMl: '', label: '' });
  const valid =
    /^\d{1,4}(\.\d{1,2})?$/.test(v.volumeMl) && Number(v.volumeMl) > 0 && v.label.trim();

  return (
    <section
      aria-labelledby="presets-heading"
      className="space-y-4 border border-beige-300 bg-white p-4"
    >
      <h2 id="presets-heading" className="text-xl">
        Size presets
      </h2>
      <p className="text-sm text-charcoal-700">
        Shortcuts for common bottle sizes. Any custom size can still be added on a product.
      </p>
      {isLoading && <Spinner label="Loading sizes" />}
      <ul className="flex flex-wrap gap-2 text-sm">
        {data?.map((p) => (
          <li key={p.id} className="flex items-center gap-2 border border-beige-300 px-3 py-1">
            {formatMl(p.volumeMl)} · {p.label}
            <button
              type="button"
              aria-label={`Remove ${p.label} preset`}
              className="text-charcoal-700"
              onClick={() => remove.mutate(p.id)}
            >
              ×
            </button>
          </li>
        ))}
      </ul>
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          create.mutate(
            { volumeMl: v.volumeMl, label: v.label.trim(), sortOrder: data?.length ?? 0 },
            { onSuccess: () => setV({ volumeMl: '', label: '' }) },
          );
        }}
      >
        <Field label="Size (ml)">
          <Input
            inputMode="decimal"
            value={v.volumeMl}
            onChange={(e) => setV({ ...v, volumeMl: e.target.value })}
            className="w-28"
          />
        </Field>
        <Field label="Label">
          <Input
            value={v.label}
            onChange={(e) => setV({ ...v, label: e.target.value })}
            placeholder="e.g. Travel"
          />
        </Field>
        <Button type="submit" variant="outline" disabled={!valid} loading={create.isPending}>
          Add size
        </Button>
      </form>
      {(create.isError || remove.isError) && (
        <Alert tone="error">{errorText(create.error ?? remove.error)}</Alert>
      )}
    </section>
  );
}

export function CatalogSetupPage() {
  return (
    <div className="space-y-6">
      <AdminPageHeader title="Categories and sizes" />
      <CategoriesSection />
      <SizePresetsSection />
    </div>
  );
}
