import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { PAYMENT_METHOD_LABELS, type PaymentStatus } from '@khas/shared';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { Spinner } from '@/components/ui/Spinner';
import { usePublicSettings } from '@/features/settings/useSettings';
import { formatDate, formatMl, formatMoney } from '@/lib/format';
import { whatsappLink } from '@/lib/whatsapp';
import { useCartStore } from '@/stores/cart';
import { useCancelOrder, useMyOrder, useReorder, useSubmitPaymentProof } from './api';
import { OrderStatusBadge } from './OrderStatusBadge';
import { OrderTimeline } from './OrderTimeline';
import { OrderTotals } from './OrderTotals';
import type { CustomerOrder } from './types';

const PAYMENT_STATUS_TEXT: Record<PaymentStatus, string> = {
  unpaid: 'Not paid yet',
  pending_verification: 'Payment submitted — awaiting verification',
  paid: 'Paid',
  refunded: 'Refunded',
  failed: 'Payment failed',
};

export function OrderDetailPage() {
  const { id = '' } = useParams();
  const [params] = useSearchParams();
  const { data: order, isLoading, isError } = useMyOrder(id);

  if (isLoading) return <Spinner label="Loading order" />;
  if (isError || !order)
    return (
      <div className="mx-auto max-w-xl px-4 py-24 text-center">
        <h1 className="text-3xl">Order not found</h1>
        <Link to="/account/orders" className="mt-6 inline-block underline underline-offset-4">
          Back to my orders
        </Link>
      </div>
    );

  return (
    <div className="mx-auto max-w-5xl px-4 py-12">
      {params.get('placed') && (
        <Alert tone="success" className="mb-8">
          Thank you! Your order {order.orderNumber} has been placed. We will confirm it shortly.
        </Alert>
      )}
      <div className="mb-8 flex flex-wrap items-center gap-4">
        <h1 className="text-4xl">Order {order.orderNumber}</h1>
        <OrderStatusBadge status={order.status} />
      </div>
      <p className="-mt-6 mb-8 text-sm text-charcoal-700">
        Placed {formatDate(order.createdAt, true)}
      </p>

      <div className="grid gap-10 lg:grid-cols-[1fr_340px]">
        <div className="space-y-10">
          <section aria-labelledby="items-heading">
            <h2 id="items-heading" className="mb-4 text-2xl">
              Items
            </h2>
            <ul className="divide-y divide-beige-300 border-y border-beige-300 text-sm">
              {order.items.map((i) => (
                <li key={i.id} className="flex justify-between gap-4 py-3">
                  <span>
                    <span className="font-medium">{i.perfumeName}</span> · {formatMl(i.volumeMl)} ·{' '}
                    {i.variantLabel} × {i.quantity}
                  </span>
                  <span>{formatMoney(i.lineTotal)}</span>
                </li>
              ))}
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

          <PaymentSection order={order} />

          <section aria-labelledby="ship-heading" className="text-sm">
            <h2 id="ship-heading" className="mb-4 text-2xl">
              Delivery
            </h2>
            <p className="font-medium">{order.shipping.name}</p>
            <p>{order.shipping.phone}</p>
            <p>
              {order.shipping.line1}
              {order.shipping.line2 ? `, ${order.shipping.line2}` : ''}, {order.shipping.city}
              {order.shipping.postalCode ? ` ${order.shipping.postalCode}` : ''}
            </p>
            {order.courierName && (
              <p className="mt-3">
                Courier: <span className="font-medium">{order.courierName}</span>
                {order.trackingNumber && <> · Tracking {order.trackingNumber}</>}
              </p>
            )}
          </section>
        </div>

        <aside className="space-y-8">
          <section aria-labelledby="progress-heading">
            <h2 id="progress-heading" className="mb-4 text-2xl">
              Progress
            </h2>
            <OrderTimeline status={order.status} timeline={order.timeline} />
          </section>
          <ReorderSection orderId={order.id} />
          <CancelSection order={order} />
          <HelpSection orderNumber={order.orderNumber} />
        </aside>
      </div>
    </div>
  );
}

function PaymentSection({ order }: { order: CustomerOrder }) {
  const settings = usePublicSettings();
  const proof = useSubmitPaymentProof(order.id);
  const [reference, setReference] = useState('');
  const bank = settings.data?.['payments.bankDetails'];
  const needsProof =
    order.paymentMethod === 'bank_transfer' &&
    order.status !== 'cancelled' &&
    (order.paymentStatus === 'unpaid' || order.paymentStatus === 'failed');

  return (
    <section aria-labelledby="payment-heading" className="text-sm">
      <h2 id="payment-heading" className="mb-4 text-2xl">
        Payment
      </h2>
      <p>
        {PAYMENT_METHOD_LABELS[order.paymentMethod]} · {PAYMENT_STATUS_TEXT[order.paymentStatus]}
      </p>
      {order.payment?.reference && (
        <p className="text-charcoal-700">Reference: {order.payment.reference}</p>
      )}
      {needsProof && (
        <div className="mt-4 space-y-4 border border-beige-300 bg-cream-50 p-4">
          {bank?.accountNumber ? (
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
              <dt className="text-charcoal-700">Bank</dt>
              <dd>{bank.bankName}</dd>
              <dt className="text-charcoal-700">Account title</dt>
              <dd>{bank.accountTitle}</dd>
              <dt className="text-charcoal-700">Account number</dt>
              <dd className="font-mono">{bank.accountNumber}</dd>
              {bank.iban && (
                <>
                  <dt className="text-charcoal-700">IBAN</dt>
                  <dd className="font-mono">{bank.iban}</dd>
                </>
              )}
              <dt className="text-charcoal-700">Amount</dt>
              <dd className="font-medium">{formatMoney(order.grandTotal)}</dd>
            </dl>
          ) : (
            <p>Please contact us for bank transfer details.</p>
          )}
          <form
            className="flex flex-wrap items-end gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (reference.trim().length >= 3) proof.mutate({ reference: reference.trim() });
            }}
          >
            <div className="min-w-56 flex-1">
              <Field label="Transaction reference" error={proof.error?.message}>
                <Input
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                  minLength={3}
                  maxLength={100}
                />
              </Field>
            </div>
            <Button type="submit" loading={proof.isPending} disabled={reference.trim().length < 3}>
              Submit payment
            </Button>
          </form>
        </div>
      )}
    </section>
  );
}

function CancelSection({ order }: { order: CustomerOrder }) {
  const cancel = useCancelOrder(order.id);
  const [confirming, setConfirming] = useState(false);
  if (order.status !== 'pending') return null;
  return (
    <section className="space-y-3 text-sm">
      {cancel.isError && <Alert tone="error">{cancel.error.message}</Alert>}
      {confirming ? (
        <div className="space-y-3 border border-red-300 p-4">
          <p>Cancel this order? This cannot be undone.</p>
          <div className="flex gap-2">
            <Button
              variant="danger"
              size="sm"
              loading={cancel.isPending}
              onClick={() => cancel.mutate(null)}
            >
              Yes, cancel order
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setConfirming(false)}>
              Keep order
            </Button>
          </div>
        </div>
      ) : (
        <Button variant="outline" size="sm" onClick={() => setConfirming(true)}>
          Cancel order
        </Button>
      )}
    </section>
  );
}

function ReorderSection({ orderId }: { orderId: string }) {
  const reorder = useReorder(orderId);
  const add = useCartStore((s) => s.add);
  const navigate = useNavigate();
  const [skipped, setSkipped] = useState<string[]>([]);
  return (
    <section className="space-y-2 text-sm">
      <Button
        variant="outline"
        size="sm"
        loading={reorder.isPending}
        onClick={() =>
          reorder.mutate(undefined, {
            onSuccess: (lines) => {
              const available = lines.filter((l) => l.available);
              for (const { available: _a, ...line } of available) add(line);
              const missing = lines.filter((l) => !l.available).map((l) => l.perfumeName);
              setSkipped(missing);
              if (available.length && !missing.length) void navigate('/cart');
            },
          })
        }
      >
        Order again
      </Button>
      {skipped.length > 0 && (
        <Alert tone="warning">
          No longer available: {skipped.join(', ')}.{' '}
          <Link to="/cart" className="underline">
            Go to cart
          </Link>
        </Alert>
      )}
      {reorder.isError && <Alert tone="error">{reorder.error.message}</Alert>}
    </section>
  );
}

function HelpSection({ orderNumber }: { orderNumber: string }) {
  const settings = usePublicSettings();
  const href = whatsappLink(
    settings.data?.['contact.whatsapp'],
    `Hello, I have a question about my order ${orderNumber}.`,
  );
  if (!href) return null;
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="block text-sm underline underline-offset-4"
    >
      Questions? Message us on WhatsApp
    </a>
  );
}
