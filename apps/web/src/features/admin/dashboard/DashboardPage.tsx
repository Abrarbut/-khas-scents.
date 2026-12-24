import { ORDER_STATUS_LABELS, ORDER_STATUSES } from '@khas/shared';
import { Link } from 'react-router';
import { Alert } from '@/components/ui/Alert';
import { Spinner } from '@/components/ui/Spinner';
import { formatMoney } from '@/lib/format';
import { AdminPageHeader } from '../AdminLayout';
import { useDashboard } from './api';

function Stat({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <div className="border border-beige-300 bg-white p-4">
      <p className="text-xs uppercase tracking-wider text-charcoal-700">{label}</p>
      <p className="mt-2 font-display text-3xl">{value}</p>
      {hint && <p className="mt-1 text-xs text-charcoal-700">{hint}</p>}
    </div>
  );
}

export function DashboardPage() {
  const { data, isLoading, isError } = useDashboard();
  if (isLoading) return <Spinner label="Loading dashboard" />;
  if (isError || !data) return <Alert tone="error">Could not load the dashboard.</Alert>;
  const maxDaily = Math.max(1, ...data.daily.map((d) => d.orders));

  return (
    <div className="space-y-8">
      <AdminPageHeader title="Dashboard">
        <p className="text-sm text-charcoal-700">
          {data.period.from} – {data.period.to}
        </p>
      </AdminPageHeader>

      <section aria-label="Key figures" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat
          label="Orders"
          value={data.orders.count}
          hint={`${data.orders.cancelled} cancelled`}
        />
        <Link to="/admin/orders?status=pending" className="block hover:opacity-90">
          <Stat label="Awaiting confirmation" value={data.orders.pendingAction} />
        </Link>
        {data.finance ? (
          <>
            <Stat
              label="Revenue"
              value={formatMoney(data.finance.revenue)}
              hint={`${formatMoney(data.finance.paidRevenue)} paid`}
            />
            <Stat label="Average order" value={formatMoney(data.finance.averageOrderValue)} />
          </>
        ) : (
          <>
            <Stat label="In production" value={data.production.inProduction} />
            <Stat label="Awaiting QC" value={data.production.awaitingQc} />
          </>
        )}
      </section>

      <div className="grid gap-8 xl:grid-cols-2">
        <section aria-labelledby="daily-heading" className="border border-beige-300 bg-white p-4">
          <h2 id="daily-heading" className="mb-4 text-xl">
            Orders per day
          </h2>
          {data.daily.length === 0 ? (
            <p className="text-sm text-charcoal-700">No orders in this period.</p>
          ) : (
            <ul className="space-y-1.5 text-xs">
              {data.daily.map((d) => (
                <li key={d.day} className="grid grid-cols-[80px_1fr_auto] items-center gap-3">
                  <span className="text-charcoal-700">{d.day.slice(5)}</span>
                  <span
                    className="h-3 bg-gold-500"
                    style={{ width: `${(d.orders / maxDaily) * 100}%` }}
                    aria-hidden
                  />
                  <span>
                    {d.orders}
                    {d.revenue ? ` · ${formatMoney(d.revenue)}` : ''}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="status-heading" className="border border-beige-300 bg-white p-4">
          <h2 id="status-heading" className="mb-4 text-xl">
            Orders by status
          </h2>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm">
            {ORDER_STATUSES.map((s) => (
              <div key={s} className="flex justify-between border-b border-beige-200 py-1">
                <dt>
                  <Link to={`/admin/orders?status=${s}`} className="hover:text-gold-700">
                    {ORDER_STATUS_LABELS[s]}
                  </Link>
                </dt>
                <dd>{data.orders.byStatus[s] ?? 0}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section aria-labelledby="top-heading" className="border border-beige-300 bg-white p-4">
          <h2 id="top-heading" className="mb-4 text-xl">
            Best sellers
          </h2>
          {data.topPerfumes.length === 0 ? (
            <p className="text-sm text-charcoal-700">No sales in this period.</p>
          ) : (
            <ol className="space-y-2 text-sm">
              {data.topPerfumes.map((p) => (
                <li key={p.perfumeId} className="flex justify-between">
                  <span>{p.name}</span>
                  <span className="text-charcoal-700">
                    {p.units} sold{p.revenue ? ` · ${formatMoney(p.revenue)}` : ''}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section aria-labelledby="low-heading" className="border border-beige-300 bg-white p-4">
          <h2 id="low-heading" className="mb-4 text-xl">
            Low stock
          </h2>
          {data.lowStock.length === 0 ? (
            <p className="text-sm text-charcoal-700">All materials are above their thresholds.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {data.lowStock.map((i) => (
                <li key={i.id} className="flex justify-between">
                  <span>
                    {i.name} <span className="text-xs text-charcoal-700">{i.sku}</span>
                  </span>
                  <span className="text-red-800">
                    {Number(i.availableQty)} / {Number(i.minStockThreshold)} {i.unit}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {data.finance && (
        <section
          aria-labelledby="margin-heading"
          className="grid gap-4 sm:grid-cols-3 lg:grid-cols-5"
        >
          <h2 id="margin-heading" className="sr-only">
            Completed production
          </h2>
          <Stat
            label="Completed production revenue"
            value={formatMoney(data.finance.completedProduction.revenue)}
          />
          <Stat
            label="Material cost"
            value={formatMoney(data.finance.completedProduction.materialCost)}
          />
          <Stat
            label="Estimated gross margin"
            value={formatMoney(data.finance.completedProduction.grossMargin)}
            hint="Before expenses and delivery costs"
          />
          <Stat
            label="Operating expenses"
            value={formatMoney(data.finance.expenses)}
            hint="Dated in this period"
          />
          <Stat
            label="Estimated operating profit"
            value={formatMoney(data.finance.estimatedOperatingProfit)}
            hint="Gross margin minus expenses — an estimate"
          />
        </section>
      )}
    </div>
  );
}
