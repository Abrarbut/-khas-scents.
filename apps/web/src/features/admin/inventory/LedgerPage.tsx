import { Link, useSearchParams } from 'react-router';
import { INVENTORY_TXN_TYPES } from '@khas/shared';
import { Alert } from '@/components/ui/Alert';
import { Pagination } from '@/components/ui/Pagination';
import { Select } from '@/components/ui/Select';
import { Spinner } from '@/components/ui/Spinner';
import { formatDate } from '@/lib/format';
import { AdminPageHeader } from '../AdminLayout';
import { useLedger } from './api';

const label = (s: string) => s.replace(/_/g, ' ');
const signed = (v: string) => (Number(v) > 0 ? `+${Number(v)}` : String(Number(v)));

/** Read-only view of the immutable stock ledger (spec §6.6). */
export function LedgerPage() {
  const [params, setParams] = useSearchParams();
  const q = {
    page: Math.max(1, Number(params.get('page')) || 1),
    itemId: params.get('itemId') ?? undefined,
    type: params.get('type') ?? undefined,
  };
  const { data, isLoading, isError } = useLedger(q);
  const set = (k: string, v?: string) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v);
    else next.delete(k);
    if (k !== 'page') next.delete('page');
    setParams(next);
  };

  return (
    <div className="space-y-6">
      <Link to="/admin/inventory" className="text-sm underline underline-offset-4">
        ← Inventory
      </Link>
      <AdminPageHeader title="Stock history">
        {q.itemId && (
          <button type="button" className="text-sm underline" onClick={() => set('itemId')}>
            Show all materials
          </button>
        )}
        <Select
          aria-label="Movement type"
          className="w-48"
          value={q.type ?? ''}
          onChange={(e) => set('type', e.target.value || undefined)}
        >
          <option value="">All movements</option>
          {INVENTORY_TXN_TYPES.map((t) => (
            <option key={t} value={t}>
              {label(t)}
            </option>
          ))}
        </Select>
      </AdminPageHeader>
      {isLoading && <Spinner label="Loading stock history" />}
      {isError && <Alert tone="error">Could not load stock history.</Alert>}
      {data && (
        <>
          <div className="overflow-x-auto border border-beige-300 bg-white">
            <table className="w-full text-left text-sm">
              <thead className="bg-cream-100 text-xs uppercase tracking-wider text-charcoal-700">
                <tr>
                  <th className="p-3">When</th>
                  <th className="p-3">Material</th>
                  <th className="p-3">Movement</th>
                  <th className="p-3 text-right">Stock change</th>
                  <th className="p-3 text-right">Reserved change</th>
                  <th className="p-3 text-right">Stock after</th>
                  <th className="p-3">Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-beige-200">
                {data.data.map((t) => (
                  <tr key={t.id}>
                    <td className="whitespace-nowrap p-3 text-xs">
                      {formatDate(t.createdAt, true)}
                      {t.actorEmail && <p className="text-charcoal-700">{t.actorEmail}</p>}
                    </td>
                    <td className="p-3">
                      {t.itemName} <span className="text-xs text-charcoal-700">{t.sku}</span>
                    </td>
                    <td className="p-3 capitalize">{label(t.type)}</td>
                    <td className="p-3 text-right">
                      {Number(t.qtyChange) === 0 ? '—' : `${signed(t.qtyChange)} ${t.unit}`}
                    </td>
                    <td className="p-3 text-right">
                      {Number(t.reservedChange) === 0 ? '—' : signed(t.reservedChange)}
                    </td>
                    <td className="p-3 text-right">{Number(t.qtyAfter)}</td>
                    <td className="p-3 text-xs">
                      {t.reason}
                      {t.orderId && (
                        <Link to={`/admin/orders/${t.orderId}`} className="ml-1 underline">
                          order
                        </Link>
                      )}
                    </td>
                  </tr>
                ))}
                {data.data.length === 0 && (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-charcoal-700">
                      No stock movements yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <Pagination
            page={q.page}
            pageSize={data.meta.pageSize}
            total={data.meta.total}
            onChange={(p) => set('page', String(p))}
          />
        </>
      )}
    </div>
  );
}
