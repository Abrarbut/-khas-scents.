import { useState } from 'react';
import { useSearchParams } from 'react-router';
import type { AppRole } from '@khas/shared';
import { Alert } from '@/components/ui/Alert';
import { Input } from '@/components/ui/Input';
import { Pagination } from '@/components/ui/Pagination';
import { Select } from '@/components/ui/Select';
import { Spinner } from '@/components/ui/Spinner';
import { useAuth } from '@/features/auth/useAuth';
import { ApiClientError } from '@/lib/api';
import { formatDate } from '@/lib/format';
import { AdminPageHeader } from '../AdminLayout';
import { useRoleChange, useUsers, type AdminUser } from './api';

/** Staff roles that can be granted here; every account is always a customer. */
const STAFF_ROLES: { role: AppRole; label: string; hint: string }[] = [
  { role: 'owner', label: 'Owner', hint: 'Everything, including roles and finance' },
  { role: 'admin', label: 'Admin', hint: 'Run the shop, products and formulas' },
  { role: 'order_staff', label: 'Orders', hint: 'Orders and customers, no costs' },
  { role: 'production_staff', label: 'Production', hint: 'Batches and stock, no prices' },
];

function RoleToggles({
  user,
  canWrite,
  isSelf,
}: {
  user: AdminUser;
  canWrite: boolean;
  isSelf: boolean;
}) {
  const change = useRoleChange();
  return (
    <div className="space-y-1">
      <div className="flex flex-wrap gap-3">
        {STAFF_ROLES.map(({ role, label, hint }) => (
          <label key={role} className="flex items-center gap-1.5 text-sm" title={hint}>
            <input
              type="checkbox"
              className="accent-gold-600"
              aria-label={`${label} role for ${user.email}`}
              checked={user.roles.includes(role)}
              disabled={!canWrite || isSelf || change.isPending}
              onChange={(e) => change.mutate({ id: user.id, role, grant: e.target.checked })}
            />
            {label}
          </label>
        ))}
      </div>
      {change.isError && (
        <p className="text-xs text-red-700">
          {change.error instanceof ApiClientError
            ? change.error.message
            : 'Could not change the role.'}
        </p>
      )}
    </div>
  );
}

export function UsersPage() {
  const { can, me } = useAuth();
  const [params, setParams] = useSearchParams();
  const filters = {
    page: Math.max(1, Number(params.get('page')) || 1),
    search: params.get('search') ?? undefined,
    role: (params.get('role') as AppRole | null) ?? undefined,
  };
  const [search, setSearch] = useState(filters.search ?? '');
  const { data, isLoading, isError } = useUsers(filters);
  const set = (k: string, v: string | undefined) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v);
    else next.delete(k);
    if (k !== 'page') next.delete('page');
    setParams(next);
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader title="Customers and team" />
      <p className="text-sm text-charcoal-700">
        Staff sign up like customers, then get a role here. You cannot change your own roles, and at
        least one owner must remain.
      </p>
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          set('search', search.trim() || undefined);
        }}
      >
        <Input
          aria-label="Search by name, email or phone"
          placeholder="Search by name, email or phone"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="min-w-64"
        />
        <Select
          aria-label="Filter by role"
          value={filters.role ?? ''}
          onChange={(e) => set('role', e.target.value || undefined)}
        >
          <option value="">Everyone</option>
          {STAFF_ROLES.map((r) => (
            <option key={r.role} value={r.role}>
              {r.label}
            </option>
          ))}
        </Select>
      </form>
      {isLoading && <Spinner label="Loading people" />}
      {isError && <Alert tone="error">Could not load people.</Alert>}
      {data && (
        <>
          <ul className="divide-y divide-beige-200 border border-beige-300 bg-white">
            {data.data.map((u) => (
              <li key={u.id} className="grid gap-2 p-3 sm:grid-cols-[1fr_auto] sm:items-center">
                <div className="text-sm">
                  <p className="font-medium">{u.fullName ?? u.email}</p>
                  <p className="text-xs text-charcoal-700">
                    {u.email}
                    {u.phone ? ` · ${u.phone}` : ''} · joined {formatDate(u.createdAt)}
                  </p>
                </div>
                <RoleToggles user={u} canWrite={can('roles:write')} isSelf={me?.id === u.id} />
              </li>
            ))}
          </ul>
          {data.data.length === 0 && <p className="text-sm text-charcoal-700">Nobody matches.</p>}
          <Pagination
            page={filters.page}
            pageSize={data.meta.pageSize}
            total={data.meta.total}
            onChange={(p) => set('page', String(p))}
          />
        </>
      )}
    </div>
  );
}
