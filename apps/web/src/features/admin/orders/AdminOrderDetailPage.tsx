import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { ORDER_STATUS_LABELS, PAYMENT_METHOD_LABELS, type OrderStatus } from '@khas/shared';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { Input, Textarea } from '@/components/ui/Input';
import { Spinner } from '@/components/ui/Spinner';
import { useAuth } from '@/features/auth/useAuth';
import { OrderStatusBadge } from '@/features/orders/OrderStatusBadge';
import { OrderTotals } from '@/features/orders/OrderTotals';
import { ApiClientError } from '@/lib/api';
import { formatDate, formatMl, formatMoney } from '@/lib/format';
import { AdminPageHeader } from '../AdminLayout';
import {
  useAdminOrder,
  useTransitionOrder,
  useUpdateOrderNotes,
  useUpdatePayment,
  type AdminOrder,
} from './api';

interface Shortfall {
  itemName: string;
  unit: string;
  required: string;
  available: string;
}

/** Explains a failed transition, listing every short material for INSUFFICIENT_STOCK. */
function TransitionError({ error }: { error: unknown }) {
  if (!(error instanceof ApiClientError)) return <Alert tone="error">Something went wrong.</Alert>;
  if (error.code === 'INSUFFICIENT_STOCK' && Array.isArray(error.details)) {
    return (
      <Alert tone="error">
        <p className="font-medium">Not enough materials to confirm this order:</p>
        <ul className="mt-2 list-disc pl-5">
          {(error.details as Shortfall[]).map((s) => (
            <li key={s.itemName}>
              {s.itemName}: needs {Number(s.required)} {s.unit}, available {Number(s.available)}{' '}
              {s.unit}
            </li>
          ))}
        </ul>
      </Alert>
    );
  }
  return <Alert tone="error">{error.message}</Alert>;
}

function TransitionPanel({ order }: { order: AdminOrder }) {
  const transition = useTransitionOrder(order.id);
  const [target, setTarget] = useState<OrderStatus | null>(null);
  const [note, setNote] = useState('');
  const [customerVisible, setCustomerVisible] = useState(true);
  const [courierName, setCourierName] = useState(order.courierName ?? '');
  const [trackingNumber, setTrackingNumber] = useState(order.trackingNumber ?? '');

  if (order.allowedTransitions.length === 0) return null;
  const forward = order.allowedTransitions.filter((s) => s !== 'cancelled');
  const canCancel = order.allowedTransitions.includes('cancelled');

  const submit = () => {
    if (!target) return;
    transition.mutate(
      {
        to: target,
        note: note.trim() || null,
        customerVisible,
        ...(target === 'shipped'
          ? { courierName: courierName.trim(), trackingNumber: trackingNumber.trim() }
          : {}),
      },
      {
        onSuccess: () => {
          setTarget(null);
          setNote('');
        },
      },
    );
  };

  return (
    <section
      aria-labelledby="actions-heading"
      className="space-y-4 border border-beige-300 bg-white p-4"
    >
      <h2 id="actions-heading" className="text-xl">
        Next step
      </h2>
      <div className="flex flex-wrap gap-2">
        {forward.map((s) => (
          <Button
            key={s}
            variant={target === s ? 'primary' : 'outline'}
            size="sm"
            onClick={() => setTarget(s)}
          >
            {ORDER_STATUS_LABELS[s]}
          </Button>
        ))}
        {canCancel && (
          <Button
            variant={target === 'cancelled' ? 'danger' : 'ghost'}
            size="sm"
            onClick={() => setTarget('cancelled')}
          >
            Cancel order
          </Button>
        )}
      </div>
      {target && (
        <div className="space-y-3">
          {target === 'confirmed' && (
            <p className="text-sm text-charcoal-700">
              Confirming reserves the materials for every item using the active formula.
            </p>
          )}
          {target === 'in_production' && (
            <p className="text-sm text-charcoal-700">
              Starting production issues the reserved materials and creates a batch per item.
            </p>
          )}
          {target === 'shipped' && (
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Courier" required>
                <Input value={courierName} onChange={(e) => setCourierName(e.target.value)} />
              </Field>
              <Field label="Tracking number" required>
                <Input value={trackingNumber} onChange={(e) => setTrackingNumber(e.target.value)} />
              </Field>
            </div>
          )}
          <Field
            label={target === 'cancelled' ? 'Reason' : 'Note (optional)'}
            required={target === 'cancelled'}
          >
            <Textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={1000}
            />
          </Field>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={customerVisible}
              onChange={(e) => setCustomerVisible(e.target.checked)}
              className="accent-gold-600"
            />
            Show on the customer timeline and email the customer
          </label>
          {transition.isError && <TransitionError error={transition.error} />}
          <div className="flex gap-2">
            <Button
              variant={target === 'cancelled' ? 'danger' : 'primary'}
              loading={transition.isPending}
              disabled={
                (target === 'cancelled' && note.trim().length < 3) ||
                (target === 'shipped' && (!courierName.trim() || !trackingNumber.trim()))
              }
              onClick={submit}
            >
              {target === 'cancelled' ? 'Cancel order' : `Mark as ${ORDER_STATUS_LABELS[target]}`}
            </Button>
            <Button variant="ghost" onClick={() => setTarget(null)}>
              Back
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}

function PaymentPanel({ order }: { order: AdminOrder }) {
  const { can } = useAuth();
  const update = useUpdatePayment(order.id);
  const payment = order.payments.at(-1);
  return (
    <section
      aria-labelledby="pay-heading"
      className="space-y-3 border border-beige-300 bg-white p-4 text-sm"
    >
      <h2 id="pay-heading" className="text-xl">
        Payment
      </h2>
      <p>
        {PAYMENT_METHOD_LABELS[order.paymentMethod]} ·{' '}
        <span className="font-medium">{order.paymentStatus.replace('_', ' ')}</span>
      </p>
      {payment?.providerRef && <p>Reference: {payment.providerRef}</p>}
      {payment?.proofUrl && (
        <p>
          <a
            href={payment.proofUrl}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="underline"
          >
            View payment proof
          </a>{' '}
          <span className="text-xs text-charcoal-700">
            ({new URL(payment.proofUrl).hostname} · link sent by the customer, verify against your
            bank statement)
          </span>
        </p>
      )}
      {can('finance:write') && (
        <div className="flex flex-wrap gap-2">
          {order.paymentStatus !== 'paid' && (
            <Button
              size="sm"
              loading={update.isPending}
              onClick={() => update.mutate({ status: 'paid' })}
            >
              Mark paid
            </Button>
          )}
          {order.paymentStatus === 'pending_verification' && (
            <Button size="sm" variant="outline" onClick={() => update.mutate({ status: 'failed' })}>
              Reject payment
            </Button>
          )}
          {order.paymentStatus === 'paid' && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => update.mutate({ status: 'refunded' })}
            >
              Mark refunded
            </Button>
          )}
        </div>
      )}
      {update.isError && <Alert tone="error">{update.error.message}</Alert>}
    </section>
  );
}

function NotesPanel({ order }: { order: AdminOrder }) {
  const save = useUpdateOrderNotes(order.id);
  const [notes, setNotes] = useState(order.adminNotes ?? '');
  return (
    <section
      aria-labelledby="notes-heading"
      className="space-y-3 border border-beige-300 bg-white p-4"
    >
      <h2 id="notes-heading" className="text-xl">
        Internal notes
      </h2>
      <Textarea
        aria-label="Internal notes"
        rows={3}
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        maxLength={5000}
      />
      <div className="flex items-center gap-3">
        <Button
          size="sm"
          variant="outline"
          loading={save.isPending}
          onClick={() => save.mutate({ adminNotes: notes.trim() || null })}
        >
          Save notes
        </Button>
        {save.isSuccess && <span className="text-xs text-emerald-800">Saved</span>}
      </div>
      <p className="text-xs text-charcoal-700">Never shown to the customer.</p>
    </section>
  );
}

export function AdminOrderDetailPage() {
  const { id = '' } = useParams();
  const { data: order, isLoading, isError } = useAdminOrder(id);
  if (isLoading) return <Spinner label="Loading order" />;
  if (isError || !order) return <Alert tone="error">Order not found.</Alert>;

  return (
    <div className="space-y-6">
      <Link to="/admin/orders" className="text-sm underline underline-offset-4">
        ← All orders
      </Link>
      <AdminPageHeader title={`Order ${order.orderNumber}`}>
        <OrderStatusBadge status={order.status} />
        <Link
          to={`/admin/orders/${order.id}/invoice`}
          className="text-sm underline underline-offset-4"
        >
          Invoice
        </Link>
      </AdminPageHeader>

      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <TransitionPanel order={order} />

          <section aria-labelledby="items-heading" className="border border-beige-300 bg-white p-4">
            <h2 id="items-heading" className="mb-3 text-xl">
              Items
            </h2>
            <ul className="divide-y divide-beige-200 text-sm">
              {order.items.map((i) => {
                const batch = order.batches.find(
                  (b) => b.orderItemId === i.id && b.status !== 'cancelled',
                );
                return (
                  <li key={i.id} className="flex flex-wrap justify-between gap-2 py-2">
                    <span>
                      {i.perfumeName} · {formatMl(i.volumeMl)} × {i.quantity}
                      {batch && (
                        <Link
                          to={`/admin/production/${batch.id}`}
                          className="ml-2 text-xs underline"
                        >
                          {batch.batchNumber} ({batch.status.replace('_', ' ')})
                        </Link>
                      )}
                    </span>
                    <span>{formatMoney(i.lineTotal)}</span>
                  </li>
                );
              })}
            </ul>
            <div className="mt-4 max-w-sm sm:ml-auto">
              <OrderTotals
                subtotal={order.subtotal}
                discountTotal={order.discountTotal}
                deliveryCharge={order.deliveryCharge}
                grandTotal={order.grandTotal}
                couponCode={order.couponCode}
              />
            </div>
          </section>

          {order.reservations.length > 0 && (
            <section aria-labelledby="res-heading" className="border border-beige-300 bg-white p-4">
              <h2 id="res-heading" className="mb-3 text-xl">
                Materials
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="text-xs uppercase text-charcoal-700">
                    <tr>
                      <th className="py-1">Material</th>
                      <th className="py-1 text-right">Quantity</th>
                      <th className="py-1 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {order.reservations.map((r) => (
                      <tr key={r.id} className="border-t border-beige-200">
                        <td className="py-1">{r.itemName}</td>
                        <td className="py-1 text-right">
                          {Number(r.quantity)} {r.unit}
                        </td>
                        <td className="py-1 text-right">{r.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          <section
            aria-labelledby="history-heading"
            className="border border-beige-300 bg-white p-4"
          >
            <h2 id="history-heading" className="mb-3 text-xl">
              History
            </h2>
            <ol className="space-y-2 text-sm">
              {order.history.map((h) => (
                <li key={h.id} className="border-l-2 border-gold-500 pl-3">
                  <p>
                    <span className="font-medium">{ORDER_STATUS_LABELS[h.toStatus]}</span>{' '}
                    <span className="text-xs text-charcoal-700">
                      {formatDate(h.createdAt, true)}
                      {h.actorEmail ? ` · ${h.actorEmail}` : ''}
                      {!h.isCustomerVisible ? ' · internal' : ''}
                    </span>
                  </p>
                  {h.note && <p className="text-charcoal-700">{h.note}</p>}
                </li>
              ))}
            </ol>
          </section>
        </div>

        <div className="space-y-6">
          <section
            aria-labelledby="cust-heading"
            className="space-y-1 border border-beige-300 bg-white p-4 text-sm"
          >
            <h2 id="cust-heading" className="mb-2 text-xl">
              Customer
            </h2>
            <p className="font-medium">{order.shipping.name}</p>
            <p>
              <a href={`tel:${order.shipping.phone}`} className="underline">
                {order.shipping.phone}
              </a>
            </p>
            <p className="text-charcoal-700">{order.customer.email}</p>
            <p className="pt-2">
              {order.shipping.line1}
              {order.shipping.line2 ? `, ${order.shipping.line2}` : ''}, {order.shipping.city}
              {order.shipping.postalCode ? ` ${order.shipping.postalCode}` : ''}
            </p>
            {order.shipping.instructions && (
              <p className="text-charcoal-700">“{order.shipping.instructions}”</p>
            )}
            {order.customerNotes && (
              <p className="pt-2">
                <span className="text-xs uppercase text-charcoal-700">Customer note:</span>{' '}
                {order.customerNotes}
              </p>
            )}
            {order.courierName && (
              <p className="pt-2">
                {order.courierName} · {order.trackingNumber}
              </p>
            )}
          </section>
          <PaymentPanel order={order} />
          <NotesPanel order={order} />
        </div>
      </div>
    </div>
  );
}
