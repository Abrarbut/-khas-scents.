import { Link, useSearchParams } from 'react-router';
import { PAYMENT_METHOD_LABELS } from '@khas/shared';
import { Alert } from '@/components/ui/Alert';
import { Pagination } from '@/components/ui/Pagination';
import { Spinner } from '@/components/ui/Spinner';
import { formatDate, formatMoney } from '@/lib/format';
import { useMyOrders } from './api';
import { OrderStatusBadge } from './OrderStatusBadge';

export function OrdersPage() {
  const [params, setParams] = useSearchParams();
  const page = Math.max(1, Number(params.get('page')) || 1);
  const { data, isLoading, isError } = useMyOrders(page);

  return (
    <div className="mx-auto max-w-4xl px-4 py-12">
      <div className="mb-8 flex items-baseline justify-between">
        <h1 className="text-4xl">My orders</h1>
        <Link to="/account" className="text-sm underline underline-offset-4">
          Account settings
        </Link>
      </div>
      {isLoading && <Spinner label="Loading orders" />}
      {isError && <Alert tone="error">Could not load your orders.</Alert>}
      {data && data.data.length === 0 && (
        <div className="py-16 text-center">
          <p className="text-charcoal-700">You have not placed any orders yet.</p>
          <Link to="/shop" className="mt-4 inline-block underline underline-offset-4">
            Browse perfumes
          </Link>
        </div>
      )}
      {data && data.data.length > 0 && (
        <>
          <ul className="divide-y divide-beige-300 border-y border-beige-300">
            {data.data.map((o) => (
              <li key={o.id}>
                <Link
                  to={`/account/orders/${o.id}`}
                  className="flex flex-col gap-2 py-5 hover:bg-cream-100 sm:flex-row sm:items-center sm:justify-between sm:px-3"
                >
                  <div>
                    <p className="font-display text-xl">{o.orderNumber}</p>
                    <p className="text-sm text-charcoal-700">
                      {formatDate(o.createdAt)} · {o.itemCount} item{o.itemCount === 1 ? '' : 's'} ·{' '}
                      {PAYMENT_METHOD_LABELS[o.paymentMethod]}
                    </p>
                    <p className="text-xs text-charcoal-700/80">{o.preview.join(', ')}</p>
                  </div>
                  <div className="flex items-center gap-4">
                    <OrderStatusBadge status={o.status} />
                    <span className="font-medium">{formatMoney(o.grandTotal)}</span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-8">
            <Pagination
              page={page}
              pageSize={data.meta.pageSize}
              total={data.meta.total}
              onChange={(p) => setParams({ page: String(p) })}
            />
          </div>
        </>
      )}
    </div>
  );
}
