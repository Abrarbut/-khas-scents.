import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { GENDERS } from '@khas/shared';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { Input, Textarea } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Spinner } from '@/components/ui/Spinner';
import { useAuth } from '@/features/auth/useAuth';
import { ApiClientError } from '@/lib/api';
import { formatMl, formatMoney } from '@/lib/format';
import { AdminPageHeader } from '../AdminLayout';
import {
  useAddImage,
  useAdminPerfume,
  useArchivePerfume,
  useArchiveVariant,
  useCategories,
  useCreateVariant,
  useDeleteImage,
  useUploadImage,
  useUpdatePerfume,
  useUpdateVariant,
  type AdminPerfume,
  type AdminVariant,
} from './api';
import { FormulaSection } from './FormulaSection';

const MONEY = /^\d{1,10}(\.\d{1,2})?$/;
const errorText = (e: unknown) =>
  e instanceof ApiClientError
    ? e.details &&
      typeof e.details === 'object' &&
      'reason' in e.details &&
      e.details.reason === 'VERSION_MISMATCH'
      ? 'Someone else changed this product. Reload the page and try again.'
      : e.message
    : 'Something went wrong.';
const toList = (s: string) =>
  s
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean);

function DetailsForm({ perfume }: { perfume: AdminPerfume }) {
  const update = useUpdatePerfume(perfume.id);
  const categories = useCategories();
  const [v, setV] = useState({
    name: perfume.name,
    shortDescription: perfume.shortDescription ?? '',
    description: perfume.description ?? '',
    fragranceFamily: perfume.fragranceFamily ?? '',
    topNotes: perfume.topNotes.join(', '),
    middleNotes: perfume.middleNotes.join(', '),
    baseNotes: perfume.baseNotes.join(', '),
    occasion: perfume.occasion ?? '',
    gender: perfume.gender ?? '',
    longevity: perfume.longevity ?? '',
    projection: perfume.projection ?? '',
    isActive: perfume.isActive,
    isFeatured: perfume.isFeatured,
    isNewArrival: perfume.isNewArrival,
    categoryIds: perfume.categoryIds,
  });
  const text = (k: keyof typeof v) => ({
    value: v[k] as string,
    onChange: (e: { target: { value: string } }) => setV({ ...v, [k]: e.target.value }),
  });
  const hasSizes = perfume.variants.some((x) => x.isActive);

  return (
    <form
      className="grid gap-4 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        update.mutate({
          version: perfume.version,
          name: v.name.trim(),
          shortDescription: v.shortDescription.trim() || null,
          description: v.description.trim() || null,
          fragranceFamily: v.fragranceFamily.trim() || null,
          topNotes: toList(v.topNotes),
          middleNotes: toList(v.middleNotes),
          baseNotes: toList(v.baseNotes),
          occasion: v.occasion.trim() || null,
          gender: (v.gender || null) as AdminPerfume['gender'],
          longevity: v.longevity.trim() || null,
          projection: v.projection.trim() || null,
          isActive: v.isActive,
          isFeatured: v.isFeatured,
          isNewArrival: v.isNewArrival,
          categoryIds: v.categoryIds,
        });
      }}
    >
      <Field label="Name" required>
        <Input {...text('name')} />
      </Field>
      <Field label="Fragrance family">
        <Input {...text('fragranceFamily')} />
      </Field>
      <div className="sm:col-span-2">
        <Field label="Short description" hint="Shown on product cards">
          <Input {...text('shortDescription')} maxLength={300} />
        </Field>
      </div>
      <div className="sm:col-span-2">
        <Field label="Description">
          <Textarea rows={5} {...text('description')} />
        </Field>
      </div>
      <Field label="Top notes" hint="Comma separated">
        <Input {...text('topNotes')} />
      </Field>
      <Field label="Heart notes" hint="Comma separated">
        <Input {...text('middleNotes')} />
      </Field>
      <Field label="Base notes" hint="Comma separated">
        <Input {...text('baseNotes')} />
      </Field>
      <Field label="Gender">
        <Select {...text('gender')}>
          <option value="">—</option>
          {GENDERS.map((g) => (
            <option key={g} value={g}>
              {g}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Occasion">
        <Input {...text('occasion')} />
      </Field>
      <Field label="Longevity">
        <Input {...text('longevity')} />
      </Field>
      <Field label="Projection">
        <Input {...text('projection')} />
      </Field>
      <fieldset className="sm:col-span-2">
        <legend className="mb-2 text-xs font-medium uppercase tracking-[0.12em]">Categories</legend>
        <div className="flex flex-wrap gap-3 text-sm">
          {categories.data?.map((c) => (
            <label key={c.id} className="flex items-center gap-1.5">
              <input
                type="checkbox"
                className="accent-gold-600"
                checked={v.categoryIds.includes(c.id)}
                onChange={(e) =>
                  setV({
                    ...v,
                    categoryIds: e.target.checked
                      ? [...v.categoryIds, c.id]
                      : v.categoryIds.filter((x) => x !== c.id),
                  })
                }
              />
              {c.name}
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset className="flex flex-wrap gap-5 text-sm sm:col-span-2">
        <legend className="sr-only">Visibility</legend>
        {(
          [
            ['isActive', 'Visible in the store'],
            ['isFeatured', 'Featured'],
            ['isNewArrival', 'New arrival'],
          ] as const
        ).map(([k, l]) => (
          <label key={k} className="flex items-center gap-2">
            <input
              type="checkbox"
              className="accent-gold-600"
              checked={v[k]}
              onChange={(e) => setV({ ...v, [k]: e.target.checked })}
            />
            {l}
          </label>
        ))}
      </fieldset>
      {v.isActive && !hasSizes && (
        <Alert tone="warning" className="sm:col-span-2">
          This perfume has no active sizes yet, so customers cannot buy it.
        </Alert>
      )}
      {update.isError && (
        <Alert tone="error" className="sm:col-span-2">
          {errorText(update.error)}
        </Alert>
      )}
      <div className="flex items-center gap-3 sm:col-span-2">
        <Button type="submit" loading={update.isPending}>
          Save details
        </Button>
        {update.isSuccess && <span className="text-xs text-emerald-800">Saved</span>}
      </div>
    </form>
  );
}

function VariantRow({ variant }: { variant: AdminVariant }) {
  const update = useUpdateVariant();
  const archive = useArchiveVariant();
  const [price, setPrice] = useState(String(Number(variant.price)));
  const [discount, setDiscount] = useState(
    variant.discountPrice ? String(Number(variant.discountPrice)) : '',
  );
  const dirty =
    Number(price) !== Number(variant.price) ||
    (discount ? Number(discount) : null) !==
      (variant.discountPrice ? Number(variant.discountPrice) : null);
  const valid = MONEY.test(price) && (discount === '' || MONEY.test(discount));
  return (
    <tr className="border-t border-beige-200 align-top">
      <td className="py-2">
        {formatMl(variant.volumeMl)} · {variant.label}
        <p className="text-xs text-charcoal-700">
          min {variant.minOrderQty}
          {variant.maxOrderQty ? ` · max ${variant.maxOrderQty}` : ''}
        </p>
      </td>
      <td className="py-2 pr-2">
        <Input
          aria-label={`${variant.label} price`}
          inputMode="decimal"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          className="w-28"
        />
      </td>
      <td className="py-2 pr-2">
        <Input
          aria-label={`${variant.label} sale price`}
          inputMode="decimal"
          placeholder="—"
          value={discount}
          onChange={(e) => setDiscount(e.target.value)}
          className="w-28"
        />
      </td>
      <td className="py-2">
        <label className="flex items-center gap-1.5 text-sm">
          <input
            type="checkbox"
            className="accent-gold-600"
            checked={variant.isActive}
            onChange={(e) =>
              update.mutate({
                id: variant.id,
                version: variant.version,
                isActive: e.target.checked,
              })
            }
          />
          On sale
        </label>
      </td>
      <td className="space-x-1 whitespace-nowrap py-2 text-right">
        {dirty && (
          <Button
            size="sm"
            disabled={!valid}
            loading={update.isPending}
            onClick={() =>
              update.mutate({
                id: variant.id,
                version: variant.version,
                price,
                discountPrice: discount || null,
              })
            }
          >
            Save
          </Button>
        )}
        <Button
          size="sm"
          variant="ghost"
          loading={archive.isPending}
          onClick={() => archive.mutate(variant.id)}
        >
          Remove
        </Button>
        {(update.isError || archive.isError) && (
          <p className="text-left text-xs text-red-700">
            {errorText(update.error ?? archive.error)}
          </p>
        )}
      </td>
    </tr>
  );
}

function VariantsSection({ perfume }: { perfume: AdminPerfume }) {
  const create = useCreateVariant(perfume.id);
  const [v, setV] = useState({
    volumeMl: '',
    label: '',
    price: '',
    discountPrice: '',
    maxOrderQty: '',
  });
  const valid =
    /^\d{1,4}(\.\d{1,2})?$/.test(v.volumeMl) &&
    v.label.trim() &&
    MONEY.test(v.price) &&
    (v.discountPrice === '' || MONEY.test(v.discountPrice));
  return (
    <section
      aria-labelledby="sizes-heading"
      className="space-y-4 border border-beige-300 bg-white p-4"
    >
      <h2 id="sizes-heading" className="text-xl">
        Sizes and prices
      </h2>
      {perfume.variants.length > 0 ? (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-xs uppercase text-charcoal-700">
              <tr>
                <th className="py-1">Size</th>
                <th className="py-1">Price (Rs.)</th>
                <th className="py-1">Sale price</th>
                <th className="py-1">Status</th>
                <th>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {perfume.variants.map((x) => (
                <VariantRow key={`${x.id}-${x.version}`} variant={x} />
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="text-sm text-charcoal-700">No sizes yet.</p>
      )}
      <form
        className="grid items-end gap-2 sm:grid-cols-6"
        onSubmit={(e) => {
          e.preventDefault();
          create.mutate(
            {
              volumeMl: v.volumeMl,
              label: v.label.trim(),
              price: v.price,
              discountPrice: v.discountPrice || null,
              maxOrderQty: v.maxOrderQty ? Number(v.maxOrderQty) : null,
            },
            {
              onSuccess: () =>
                setV({ volumeMl: '', label: '', price: '', discountPrice: '', maxOrderQty: '' }),
            },
          );
        }}
      >
        <Field label="Size (ml)">
          <Input
            inputMode="decimal"
            value={v.volumeMl}
            onChange={(e) => setV({ ...v, volumeMl: e.target.value })}
          />
        </Field>
        <Field label="Label">
          <Input
            placeholder="e.g. Regular"
            value={v.label}
            onChange={(e) => setV({ ...v, label: e.target.value })}
          />
        </Field>
        <Field label="Price">
          <Input
            inputMode="decimal"
            value={v.price}
            onChange={(e) => setV({ ...v, price: e.target.value })}
          />
        </Field>
        <Field label="Sale price">
          <Input
            inputMode="decimal"
            value={v.discountPrice}
            onChange={(e) => setV({ ...v, discountPrice: e.target.value })}
          />
        </Field>
        <Field label="Max per order">
          <Input
            inputMode="numeric"
            value={v.maxOrderQty}
            onChange={(e) => setV({ ...v, maxOrderQty: e.target.value })}
          />
        </Field>
        <Button type="submit" variant="outline" disabled={!valid} loading={create.isPending}>
          Add size
        </Button>
        {create.isError && (
          <Alert tone="error" className="sm:col-span-6">
            {errorText(create.error)}
          </Alert>
        )}
      </form>
      <p className="text-xs text-charcoal-700">
        Lowest current price:{' '}
        {perfume.variants.length
          ? formatMoney(
              Math.min(...perfume.variants.map((x) => Number(x.discountPrice ?? x.price))),
            )
          : '—'}
      </p>
    </section>
  );
}

function ImagesSection({ perfume }: { perfume: AdminPerfume }) {
  const add = useAddImage(perfume.id);
  const upload = useUploadImage(perfume.id);
  const remove = useDeleteImage();
  const [url, setUrl] = useState('');
  const [fileError, setFileError] = useState<string | null>(null);
  const onFile = (file: File | undefined) => {
    setFileError(null);
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type))
      return setFileError('Use a JPEG, PNG or WebP image.');
    if (file.size > 5 * 1024 * 1024) return setFileError('Images must be 5 MB or smaller.');
    upload.mutate({ file, alt: perfume.name });
  };
  const uploadError =
    upload.error instanceof ApiClientError && upload.error.status === 503
      ? 'Image storage is not set up yet. Paste an image URL instead, or ask your developer to connect Supabase Storage.'
      : upload.isError
        ? errorText(upload.error)
        : null;
  return (
    <section
      aria-labelledby="images-heading"
      className="space-y-4 border border-beige-300 bg-white p-4"
    >
      <h2 id="images-heading" className="text-xl">
        Images
      </h2>
      <ul className="flex flex-wrap gap-3">
        {perfume.images.map((img) => (
          <li key={img.id} className="w-28 space-y-1 text-xs">
            <img
              src={img.url}
              alt={img.altText ?? ''}
              className="aspect-[4/5] w-full object-cover"
            />
            <div className="flex justify-between">
              <span>{img.isPrimary ? 'Main' : ''}</span>
              <button type="button" className="underline" onClick={() => remove.mutate(img.id)}>
                Remove
              </button>
            </div>
          </li>
        ))}
      </ul>
      <form
        className="flex flex-wrap gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          add.mutate(
            { url: url.trim(), altText: perfume.name, isPrimary: perfume.images.length === 0 },
            { onSuccess: () => setUrl('') },
          );
        }}
      >
        <Input
          aria-label="Image URL"
          placeholder="https://…"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          className="min-w-64 flex-1"
        />
        <Button
          type="submit"
          variant="outline"
          disabled={!/^https?:\/\//.test(url.trim())}
          loading={add.isPending}
        >
          Add image
        </Button>
      </form>
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <label className="inline-flex cursor-pointer items-center border border-charcoal-900 px-4 py-2 hover:bg-cream-100">
          {upload.isPending ? 'Uploading…' : 'Upload image'}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            disabled={upload.isPending}
            onChange={(e) => {
              onFile(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
        </label>
        <span className="text-xs text-charcoal-700">JPEG, PNG or WebP, up to 5 MB.</span>
      </div>
      {(fileError ?? uploadError) && <Alert tone="error">{fileError ?? uploadError}</Alert>}
      {add.isError && <Alert tone="error">{errorText(add.error)}</Alert>}
    </section>
  );
}

export function ProductEditPage() {
  const { id = '' } = useParams();
  const { can } = useAuth();
  const { data: perfume, isLoading, isError } = useAdminPerfume(id);
  const archive = useArchivePerfume(id);
  if (isLoading) return <Spinner label="Loading product" />;
  if (isError || !perfume) return <Alert tone="error">Product not found.</Alert>;

  return (
    <div className="space-y-6">
      <Link to="/admin/products" className="text-sm underline underline-offset-4">
        ← All products
      </Link>
      <AdminPageHeader title={perfume.name}>
        {perfume.isActive && !perfume.archivedAt && (
          <a
            href={`/perfumes/${perfume.slug}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-10 items-center px-3 text-sm underline"
          >
            View in store
          </a>
        )}
        <Button
          variant="outline"
          loading={archive.isPending}
          onClick={() => archive.mutate(!perfume.archivedAt)}
        >
          {perfume.archivedAt ? 'Restore' : 'Archive'}
        </Button>
      </AdminPageHeader>
      {perfume.archivedAt && (
        <Alert tone="warning">This perfume is archived and hidden from the store.</Alert>
      )}

      <section aria-labelledby="details-heading" className="border border-beige-300 bg-white p-4">
        <h2 id="details-heading" className="mb-4 text-xl">
          Details
        </h2>
        <DetailsForm key={perfume.version} perfume={perfume} />
      </section>
      <VariantsSection perfume={perfume} />
      <ImagesSection perfume={perfume} />
      {can('formulas:read') && (
        <FormulaSection perfume={perfume} canWrite={can('formulas:write')} />
      )}
    </div>
  );
}
