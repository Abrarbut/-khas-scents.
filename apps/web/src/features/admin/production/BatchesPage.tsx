import { Link, useSearchParams } from 'react-router';
import { Alert } from '@/components/ui/Alert';
import { Pagination } from '@/components/ui/Pagination';
import { Spinner } from '@/components/ui/Spinner';
import { cn } from '@/lib/cn';
import { formatDate, formatMl } from '@/lib/format';
import { AdminPageHeader } from '../AdminLayout';
import { useBatches, type BatchStatus } from './api';

export const BATCH_LABELS: Record<BatchStatus, string> = {
  planned: 'Planned',
  in_production: 'In production',
  quality_check: 'Awaiting QC',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

const TABS: (BatchStatus | undefined)[] = [
  'in_production',
  'quality_check',
  'completed',
  undefined,
];

export function BatchesPage() {
  const [params, setParams] = useSearchParams();
  const status =
    (params.get('status') as BatchStatus | null) ??
    (params.has('all') ? undefined : 'in_production');
  const page = Math.max(1, Number(params.get('page')) || 1);
  const { data, isLoading, isError } = useBatches(page, status);

  return (
    <div>
      <AdminPageHeader title="Production" />
      <div role="tablist" aria-label="Batch status" className="mb-6 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button
            key={t ?? 'all'}
            type="button"
            role="tab"
            aria-selected={status === t}
            onClick={() => setParams(t ? { status: t } : { all: '1' })}
            className={cn(
              'border px-3 py-1.5 text-sm',
              status === t
                ? 'border-charcoal-900 bg-charcoal-900 text-cream-50'
                : 'border-beige-400',
            )}
          >
            {t ? BATCH_LABELS[t] : 'All'}
          </button>
        ))}
      </div>
      {isLoading && <Spinner label="Loading batches" />}
      {isError && <Alert tone="error">Could not load production batches.</Alert>}
      {data && (
        <>
          <ul className="divide-y divide-beige-200 border border-beige-300 bg-white">
            {data.data.map((b) => (
              <li key={b.id}>
                <Link
                  to={`/admin/production/${b.id}`}
                  className="flex flex-wrap items-center justify-between gap-3 p-4 hover:bg-cream-50"
                >
                  <div>
                    <p className="font-medium">
                      {b.batchNumber} · {b.perfumeName}
                    </p>
                    <p className="text-xs text-charcoal-700">
                      {b.bottleCount} × {formatMl(b.bottleVolumeMl)} · order {b.orderNumber}
                      {b.startedAt ? ` · started ${formatDate(b.startedAt, true)}` : ''}
                    </p>
                  </div>
                  <span className="text-xs uppercase tracking-wider">{BATCH_LABELS[b.status]}</span>
                </Link>
              </li>
            ))}
            {data.data.length === 0 && (
              <li className="p-8 text-center text-sm text-charcoal-700">No batches here.</li>
            )}
          </ul>
          <div className="mt-6">
            <Pagination
              page={page}
              pageSize={data.meta.pageSize}
              total={data.meta.total}
              onChange={(p) =>
                setParams({ ...(status ? { status } : { all: '1' }), page: String(p) })
              }
            />
          </div>
        </>
      )}
    </div>
  );
}
