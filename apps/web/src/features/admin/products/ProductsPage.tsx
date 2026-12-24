import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Pagination } from '@/components/ui/Pagination';
import { Select } from '@/components/ui/Select';
import { Spinner } from '@/components/ui/Spinner';
import { AdminPageHeader } from '../AdminLayout';
import { useAdminPerfumes, useCreatePerfume } from './api';

export function ProductsPage() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const q = {
    page: Math.max(1, Number(params.get('page')) || 1),
    search: params.get('search') ?? undefined,
    status: params.get('status') ?? undefined,
  };
  const [search, setSearch] = useState(q.search ?? '');
  const [newName, setNewName] = useState('');
  const { data, isLoading, isError } = useAdminPerfumes(q);
  const create = useCreatePerfume();

  return (
    <div className="space-y-6">
      <AdminPageHeader title="Products" />
      <form
        className="flex flex-wrap items-end gap-2 border border-beige-300 bg-white p-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (newName.trim().length < 2) return;
          // New perfumes start hidden; add sizes and a formula, then publish.
          create.mutate(
            { name: newName.trim(), isActive: false },
            { onSuccess: (p) => void navigate(`/admin/products/${p.id}`) },
          );
        }}
      >
        <div className="min-w-64 flex-1">
          <Input
            aria-label="New perfume name"
            placeholder="New perfume name"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
          />
        </div>
        <Button type="submit" loading={create.isPending} disabled={newName.trim().length < 2}>
          Create perfume
        </Button>
        {create.isError && (
          <Alert tone="error" className="w-full">
            {create.error.message}
          </Alert>
        )}
      </form>

      <form
        role="search"
        className="flex flex-wrap gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          const next = new URLSearchParams(params);
          if (search.trim()) next.set('search', search.trim());
          else next.delete('search');
          next.delete('page');
          setParams(next);
        }}
      >
        <Input
          aria-label="Search products"
          placeholder="Search by name"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="max-w-xs"
        />
        <Select
          aria-label="Visibility"
          className="max-w-48"
          value={q.status ?? ''}
          onChange={(e) => {
            const next = new URLSearchParams(params);
            if (e.target.value) next.set('status', e.target.value);
            else next.delete('status');
            next.delete('page');
            setParams(next);
          }}
        >
          <option value="">Not archived</option>
          <option value="active">Visible</option>
          <option value="inactive">Hidden</option>
          <option value="archived">Archived</option>
          <option value="all">All</option>
        </Select>
      </form>

      {isLoading && <Spinner label="Loading products" />}
      {isError && <Alert tone="error">Could not load products.</Alert>}
      {data && (
        <>
          <ul className="divide-y divide-beige-200 border border-beige-300 bg-white">
            {data.data.map((p) => (
              <li key={p.id}>
                <Link
                  to={`/admin/products/${p.id}`}
                  className="flex items-center gap-4 p-3 hover:bg-cream-50"
                >
                  <div className="size-12 shrink-0 overflow-hidden bg-cream-200">
                    {p.image && <img src={p.image} alt="" className="size-full object-cover" />}
                  </div>
                  <div className="flex-1">
                    <p className="font-medium">{p.name}</p>
                    <p className="text-xs text-charcoal-700">
                      {p.variantCount} size{p.variantCount === 1 ? '' : 's'} · /{p.slug}
                    </p>
                  </div>
                  <span className="text-xs uppercase tracking-wider">
                    {p.archivedAt ? 'Archived' : p.isActive ? 'Visible' : 'Hidden'}
                    {p.isFeatured ? ' · Featured' : ''}
                  </span>
                </Link>
              </li>
            ))}
            {data.data.length === 0 && (
              <li className="p-8 text-center text-sm text-charcoal-700">No products found.</li>
            )}
          </ul>
          <Pagination
            page={q.page}
            pageSize={data.meta.pageSize}
            total={data.meta.total}
            onChange={(p) => {
              const next = new URLSearchParams(params);
              next.set('page', String(p));
              setParams(next);
            }}
          />
        </>
      )}
    </div>
  );
}
