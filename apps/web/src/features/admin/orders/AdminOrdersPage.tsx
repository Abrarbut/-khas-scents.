import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import {
  ORDER_STATUS_LABELS,
  ORDER_STATUSES,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUSES,
} from '@khas/shared';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Pagination } from '@/components/ui/Pagination';
import { Select } from '@/components/ui/Select';
import { Spinner } from '@/components/ui/Spinner';
import { OrderStatusBadge } from '@/features/orders/OrderStatusBadge';
import { downloadFile } from '@/lib/api';
import { formatDate, formatMoney } from '@/lib/format';
import { AdminPageHeader } from '../AdminLayout';
import { useAdminOrders } from './api';
import { localDay } from '@/lib/dates';

function ExportButton({ filters }: { filters: Record<string, string | number | undefined> }) {
  const [state, setState] = useState<{ busy: boolean; note?: string }>({ busy: false });
  const { page: _page, ...query } = filters;
  return (
    <div className="flex items-center gap-2">
      {state.note && <span className="text-xs text-charcoal-700">{state.note}</span>}
      <Button
        variant="outline"
        size="sm"
        loading={state.busy}
        onClick={async () => {
          setState({ busy: true });
          try {
            const day = localDay();
            const { truncated } = await downloadFile(
              '/admin/orders/export.csv',
              `orders-${day}.csv`,
              query,
            );
            setState({
              busy: false,
              note: truncated ? 'Only the newest 10,000 orders were exported.' : undefined,
            });
          } catch (e) {
            setState({ busy: false, note: e instanceof Error ? e.message : 'Export failed' });
          }
        }}
      >
        Export CSV
      </Button>
    </div>
  );
}

export function AdminOrdersPage() {
  const [params, setParams] = useSearchParams();
  const filters = {
    page: Math.max(1, Number(params.get('page')) || 1),
    status: params.get('status') ?? undefined,
    paymentStatus: params.get('paymentStatus') ?? undefined,
    q: params.get('q') ?? undefined,
  };
  const [search, setSearch] = useState(filters.q ?? '');
  const { data, isLoading, isError, isFetching } = useAdminOrders(filters);

  const set = (k: string, v: string | undefined) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v);
    else next.delete(k);
    if (k !== 'page') next.delete('page');
    setParams(next);
  };

  return (
    <div>
      <AdminPageHeader title="Orders">
        <ExportButton filters={filters} />
      </AdminPageHeader>
      <form
        className="mb-6 grid gap-3 sm:grid-cols-[1fr_200px_200px]"
        onSubmit={(e) => {
          e.preventDefault();
          set('q', search.trim() || undefined);
        }}
        role="search"
      >
        <Input
          aria-label="Search orders"
          placeholder="Order number, name, phone or email"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <Select
          aria-label="Status"
          value={filters.status ?? ''}
          onChange={(e) => set('status', e.target.value || undefined)}
        >
          <option value="">All statuses</option>
          {ORDER_STATUSES.map((s) => (
            <option key={s} value={s}>
              {ORDER_STATUS_LABELS[s]}
            </option>
          ))}
        </Select>
        <Select
          aria-label="Payment"
          value={filters.paymentStatus ?? ''}
          onChange={(e) => set('paymentStatus', e.target.value || undefined)}
        >
          <option value="">All payments</option>
          {PAYMENT_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s.replace('_', ' ')}
            </option>
          ))}
        </Select>
      </form>

      {isLoading && <Spinner label="Loading orders" />}
      {isError && <Alert tone="error">Could not load orders.</Alert>}
      {data && (
        <div className={isFetching ? 'opacity-70' : undefined}>
          <div className="overflow-x-auto border border-beige-300 bg-white">
            <table className="w-full text-left text-sm">
              <thead className="bg-cream-100 text-xs uppercase tracking-wider text-charcoal-700">
                <tr>
                  <th className="p-3">Order</th>
                  <th className="p-3">Customer</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Payment</th>
                  <th className="p-3 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-beige-200">
                {data.data.map((o) => (
                  <tr key={o.id} className="hover:bg-cream-50">
                    <td className="p-3">
                      <Link
                        to={`/admin/orders/${o.id}`}
                        className="font-medium hover:text-gold-700"
                      >
                        {o.orderNumber}
                      </Link>
                      <p className="text-xs text-charcoal-700">
                        {formatDate(o.createdAt, true)} · {o.itemCount} item
                        {o.itemCount === 1 ? '' : 's'}
                      </p>
                    </td>
                    <td className="p-3">
                      {o.customerName}
                      <p className="text-xs text-charcoal-700">
                        {o.customerPhone} · {o.city}
                      </p>
                    </td>
                    <td className="p-3">
                      <OrderStatusBadge status={o.status} />
                    </td>
                    <td className="p-3 text-xs">
                      {PAYMENT_METHOD_LABELS[o.paymentMethod]}
                      <p className="text-charcoal-700">{o.paymentStatus.replace('_', ' ')}</p>
                    </td>
                    <td className="p-3 text-right">{formatMoney(o.grandTotal)}</td>
                  </tr>
                ))}
                {data.data.length === 0 && (
                  <tr>
                    <td colSpan={5} className="p-8 text-center text-charcoal-700">
                      No orders match these filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="mt-6">
            <Pagination
              page={filters.page}
              pageSize={data.meta.pageSize}
              total={data.meta.total}
              onChange={(p) => set('page', String(p))}
            />
          </div>
        </div>
      )}
    </div>
  );
}
