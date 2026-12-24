import { Link, useParams } from 'react-router';
import { PAYMENT_METHOD_LABELS } from '@khas/shared';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { usePublicSettings } from '@/features/settings/useSettings';
import { formatDate, formatMl, formatMoney } from '@/lib/format';
import { useAdminOrder } from './api';

/** Printable invoice / packing slip. Uses the order snapshot, never live prices. */
export function InvoicePage() {
  const { id = '' } = useParams();
  const { data: order, isLoading, isError } = useAdminOrder(id);
  const settings = usePublicSettings();
  if (isLoading) return <Spinner label="Loading invoice" />;
  if (isError || !order) return <Alert tone="error">Order not found.</Alert>;
  const s = settings.data;

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-6 flex justify-between print:hidden">
        <Link to={`/admin/orders/${order.id}`} className="text-sm underline underline-offset-4">
          ← Back to order
        </Link>
        <Button onClick={() => window.print()}>Print</Button>
      </div>
      <article
        className="bg-white p-8 text-sm print:p-0"
        aria-label={`Invoice ${order.orderNumber}`}
      >
        <header className="mb-8 flex flex-wrap justify-between gap-6 border-b border-beige-300 pb-6">
          <div>
            <p className="font-display text-2xl tracking-[0.2em] text-gold-700">
              {(s?.['store.name'] ?? 'Khas Scents').toUpperCase()}
            </p>
            {s?.['contact.address'] && <p>{s['contact.address']}</p>}
            {s?.['contact.phone'] && <p>{s['contact.phone']}</p>}
            {s?.['contact.email'] && <p>{s['contact.email']}</p>}
          </div>
          <div className="text-right">
            <h1 className="text-2xl">Invoice</h1>
            <p>{order.orderNumber}</p>
            <p>{formatDate(order.createdAt)}</p>
          </div>
        </header>
        <section className="mb-8 grid gap-6 sm:grid-cols-2">
          <div>
            <h2 className="mb-1 text-xs uppercase tracking-wider text-charcoal-700">Deliver to</h2>
            <p className="font-medium">{order.shipping.name}</p>
            <p>{order.shipping.phone}</p>
            <p>
              {order.shipping.line1}
              {order.shipping.line2 ? `, ${order.shipping.line2}` : ''}
            </p>
            <p>
              {order.shipping.city}
              {order.shipping.postalCode ? ` ${order.shipping.postalCode}` : ''}
            </p>
            {order.shipping.instructions && (
              <p className="mt-1 italic">{order.shipping.instructions}</p>
            )}
          </div>
          <div className="sm:text-right">
            <h2 className="mb-1 text-xs uppercase tracking-wider text-charcoal-700">Payment</h2>
            <p>{PAYMENT_METHOD_LABELS[order.paymentMethod]}</p>
            <p className="capitalize">{order.paymentStatus.replace('_', ' ')}</p>
            {order.paymentMethod === 'cod' && order.paymentStatus !== 'paid' && (
              <p className="mt-1 font-medium">Collect {formatMoney(order.grandTotal)}</p>
            )}
          </div>
        </section>
        <table className="w-full text-left">
          <thead className="border-b border-beige-300 text-xs uppercase tracking-wider text-charcoal-700">
            <tr>
              <th className="py-2">Item</th>
              <th className="py-2 text-right">Unit price</th>
              <th className="py-2 text-right">Qty</th>
              <th className="py-2 text-right">Total</th>
            </tr>
          </thead>
          <tbody>
            {order.items.map((i) => (
              <tr key={i.id} className="border-b border-beige-200">
                <td className="py-2">
                  {i.perfumeName} · {formatMl(i.volumeMl)} ({i.variantLabel})
                </td>
                <td className="py-2 text-right">
                  {formatMoney(Number(i.unitPrice) - Number(i.discountPerUnit))}
                </td>
                <td className="py-2 text-right">{i.quantity}</td>
                <td className="py-2 text-right">{formatMoney(i.lineTotal)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <dl className="ml-auto mt-4 w-64 space-y-1">
          <div className="flex justify-between">
            <dt>Subtotal</dt>
            <dd>{formatMoney(order.subtotal)}</dd>
          </div>
          {Number(order.discountTotal) > 0 && (
            <div className="flex justify-between">
              <dt>Discount{order.couponCode ? ` (${order.couponCode})` : ''}</dt>
              <dd>− {formatMoney(order.discountTotal)}</dd>
            </div>
          )}
          <div className="flex justify-between">
            <dt>Delivery</dt>
            <dd>{Number(order.deliveryCharge) > 0 ? formatMoney(order.deliveryCharge) : 'Free'}</dd>
          </div>
          <div className="flex justify-between border-t border-beige-300 pt-2 text-base font-medium">
            <dt>Total</dt>
            <dd>{formatMoney(order.grandTotal)}</dd>
          </div>
        </dl>
        <footer className="mt-12 text-center text-xs text-charcoal-700">
          Thank you for choosing {s?.['store.name'] ?? 'Khas Scents'}.
        </footer>
      </article>
    </div>
  );
}
