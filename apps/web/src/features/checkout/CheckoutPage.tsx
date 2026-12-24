import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Link, Navigate, useNavigate } from 'react-router';
import { addressSchema, PAYMENT_METHOD_LABELS, type PaymentMethod } from '@khas/shared';
import type { z } from 'zod';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { Input, Textarea } from '@/components/ui/Input';
import { Spinner } from '@/components/ui/Spinner';
import { useAddresses } from '@/features/account/api';
import { OrderTotals } from '@/features/orders/OrderTotals';
import { usePublicSettings } from '@/features/settings/useSettings';
import { ApiClientError } from '@/lib/api';
import { formatMl, formatMoney } from '@/lib/format';
import { useCartStore, type CartLine } from '@/stores/cart';
import { usePlaceOrder, useQuote, useSyncCart } from './api';
import type { Quote, ServerCartLine } from './types';

const shippingSchema = addressSchema.omit({ label: true, isDefault: true });
type ShippingValues = z.input<typeof shippingSchema>;
type Shipping = z.infer<typeof shippingSchema>;

const ISSUE_TEXT = {
  unavailable: 'No longer available — remove it to continue.',
  below_minimum: 'Below the minimum quantity.',
  above_maximum: 'Above the maximum quantity.',
} as const;

const toLocal = (l: ServerCartLine): CartLine => ({
  variantId: l.variantId,
  perfumeSlug: l.perfumeSlug,
  perfumeName: l.perfumeName,
  variantLabel: l.variantLabel,
  volumeMl: l.volumeMl,
  unitPrice: l.unitPrice,
  imageUrl: l.imageUrl,
  quantity: l.quantity,
  minOrderQty: l.minOrderQty,
  maxOrderQty: l.maxOrderQty,
});

function checkoutError(err: unknown): string {
  if (!(err instanceof ApiClientError)) return 'Something went wrong. Please try again.';
  return err.message;
}

export function CheckoutPage() {
  const { lines, replace, clear } = useCartStore();
  const navigate = useNavigate();
  const settings = usePublicSettings();
  const addresses = useAddresses();
  const sync = useSyncCart();
  const quote = useQuote();
  // One key per checkout visit: retries of the same submission never create a second order.
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  const place = usePlaceOrder(idempotencyKey);

  const [addressId, setAddressId] = useState<string | 'new' | null>(null);
  const [saveAddress, setSaveAddress] = useState(true);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | null>(null);
  const [couponInput, setCouponInput] = useState('');
  const [couponCode, setCouponCode] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const [data, setData] = useState<Quote | null>(null);

  const form = useForm<ShippingValues, unknown, Shipping>({
    resolver: zodResolver(shippingSchema),
    defaultValues: {
      recipientName: '',
      phone: '',
      line1: '',
      line2: '',
      city: '',
      postalCode: '',
      instructions: '',
    },
  });

  // Mirror the browser cart to the server once, then keep the local cart in step with live data.
  const synced = useRef(false);
  useEffect(() => {
    if (synced.current || lines.length === 0) return;
    synced.current = true;
    sync.mutate(lines, {
      onSuccess: (server) => replace(server.filter((l) => l.issue !== 'unavailable').map(toLocal)),
    });
  }, [lines, replace, sync]);

  const saved = addresses.data ?? [];
  const selectedId = addressId ?? saved.find((a) => a.isDefault)?.id ?? saved[0]?.id ?? 'new';
  const selectedSaved = saved.find((a) => a.id === selectedId);
  const watchedCity = useWatch({ control: form.control, name: 'city' });
  const city = selectedSaved?.city ?? watchedCity;

  const enabled = settings.data?.['payments.enabled'] ?? [];
  const method = paymentMethod ?? enabled[0] ?? null;

  // Re-price whenever the delivery city or coupon changes (after the cart sync).
  const { mutate: requote } = quote;
  const debouncedCity = useDebounced(city, 400);
  useEffect(() => {
    if (!sync.isSuccess) return;
    requote({ couponCode, city: debouncedCity }, { onSuccess: setData });
  }, [sync.isSuccess, couponCode, debouncedCity, requote]);

  const blockingIssue = data?.hasIssues ?? false;
  const canSubmit = !!data && data.itemCount > 0 && !blockingIssue && !!method && !place.isPending;

  const submit = async () => {
    if (!method || !data) return;
    let address: Shipping | undefined;
    if (selectedId === 'new') {
      const valid = await form.trigger();
      if (!valid) return;
      address = form.getValues() as Shipping;
    }
    place.mutate(
      {
        ...(address ? { address, saveAddress } : { addressId: selectedId }),
        paymentMethod: method,
        couponCode: couponCode ?? undefined,
        customerNotes: notes.trim() || undefined,
      },
      {
        onSuccess: (order) => {
          clear();
          void navigate(`/account/orders/${order.id}?placed=1`, { replace: true });
        },
      },
    );
  };

  const lineIssues = useMemo(
    () => new Map((data?.lines ?? []).map((l) => [l.variantId, l.issue])),
    [data],
  );

  if (lines.length === 0 && !place.isSuccess) return <Navigate to="/cart" replace />;

  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <h1 className="mb-8 text-4xl">Checkout</h1>
      {sync.isError && <Alert tone="error">{checkoutError(sync.error)}</Alert>}
      <div className="grid gap-10 lg:grid-cols-[1fr_380px]">
        <div className="space-y-10">
          <section aria-labelledby="ship-heading">
            <h2 id="ship-heading" className="mb-4 text-2xl">
              Delivery address
            </h2>
            {addresses.isLoading ? (
              <Spinner label="Loading addresses" />
            ) : (
              <div className="space-y-3">
                {saved.map((a) => (
                  <label
                    key={a.id}
                    className="flex cursor-pointer gap-3 border border-beige-300 bg-cream-50 p-4 text-sm has-[:checked]:border-gold-600"
                  >
                    <input
                      type="radio"
                      name="address"
                      checked={selectedId === a.id}
                      onChange={() => setAddressId(a.id)}
                      className="mt-1 accent-gold-600"
                    />
                    <span>
                      <span className="font-medium">{a.recipientName}</span> · {a.phone}
                      <br />
                      {a.line1}
                      {a.line2 ? `, ${a.line2}` : ''}, {a.city}
                    </span>
                  </label>
                ))}
                {saved.length > 0 && (
                  <label className="flex cursor-pointer gap-3 border border-beige-300 bg-cream-50 p-4 text-sm has-[:checked]:border-gold-600">
                    <input
                      type="radio"
                      name="address"
                      checked={selectedId === 'new'}
                      onChange={() => setAddressId('new')}
                      className="accent-gold-600"
                    />
                    Use a new address
                  </label>
                )}
                {selectedId === 'new' && (
                  <div className="grid gap-4 border border-beige-300 p-4 sm:grid-cols-2">
                    <Field
                      label="Recipient name"
                      error={form.formState.errors.recipientName?.message}
                      required
                    >
                      <Input autoComplete="name" {...form.register('recipientName')} />
                    </Field>
                    <Field
                      label="Phone"
                      error={form.formState.errors.phone?.message}
                      required
                      hint="For delivery and order updates"
                    >
                      <Input type="tel" autoComplete="tel" {...form.register('phone')} />
                    </Field>
                    <div className="sm:col-span-2">
                      <Field label="Address" error={form.formState.errors.line1?.message} required>
                        <Input autoComplete="address-line1" {...form.register('line1')} />
                      </Field>
                    </div>
                    <div className="sm:col-span-2">
                      <Field label="Area / landmark" error={form.formState.errors.line2?.message}>
                        <Input autoComplete="address-line2" {...form.register('line2')} />
                      </Field>
                    </div>
                    <Field label="City" error={form.formState.errors.city?.message} required>
                      <Input autoComplete="address-level2" {...form.register('city')} />
                    </Field>
                    <Field label="Postal code" error={form.formState.errors.postalCode?.message}>
                      <Input autoComplete="postal-code" {...form.register('postalCode')} />
                    </Field>
                    <div className="sm:col-span-2">
                      <Field
                        label="Delivery instructions"
                        error={form.formState.errors.instructions?.message}
                      >
                        <Textarea rows={2} {...form.register('instructions')} />
                      </Field>
                    </div>
                    <label className="flex items-center gap-2 text-sm sm:col-span-2">
                      <input
                        type="checkbox"
                        checked={saveAddress}
                        onChange={(e) => setSaveAddress(e.target.checked)}
                        className="accent-gold-600"
                      />
                      Save this address to my account
                    </label>
                  </div>
                )}
              </div>
            )}
          </section>

          <section aria-labelledby="pay-heading">
            <h2 id="pay-heading" className="mb-4 text-2xl">
              Payment
            </h2>
            <div className="space-y-3">
              {enabled.map((m) => (
                <label
                  key={m}
                  className="flex cursor-pointer gap-3 border border-beige-300 bg-cream-50 p-4 text-sm has-[:checked]:border-gold-600"
                >
                  <input
                    type="radio"
                    name="payment"
                    checked={method === m}
                    onChange={() => setPaymentMethod(m)}
                    className="mt-0.5 accent-gold-600"
                  />
                  <span>
                    <span className="font-medium">{PAYMENT_METHOD_LABELS[m]}</span>
                    <span className="block text-charcoal-700">
                      {m === 'cod'
                        ? 'Pay in cash when your order arrives.'
                        : 'Transfer the total after placing your order, then share the transaction reference on the order page.'}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          </section>

          <section aria-labelledby="notes-heading">
            <h2 id="notes-heading" className="mb-4 text-2xl">
              Notes
            </h2>
            <Field label="Order notes (optional)">
              <Textarea
                rows={3}
                maxLength={1000}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </Field>
          </section>
        </div>

        <aside
          className="h-fit space-y-6 border border-beige-300 bg-cream-50 p-6"
          aria-labelledby="summary-heading"
        >
          <h2 id="summary-heading" className="text-2xl">
            Order summary
          </h2>
          {!data ? (
            <Spinner label="Calculating totals" />
          ) : (
            <>
              <ul className="space-y-3 text-sm">
                {data.lines.map((l) => (
                  <li key={l.variantId}>
                    <div className="flex justify-between gap-3">
                      <span>
                        {l.perfumeName} · {formatMl(l.volumeMl)} × {l.quantity}
                      </span>
                      <span>{formatMoney(l.lineTotal)}</span>
                    </div>
                    {lineIssues.get(l.variantId) && (
                      <p className="text-xs text-red-700">
                        {ISSUE_TEXT[lineIssues.get(l.variantId)!]}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
              <form
                className="flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  setCouponCode(couponInput.trim() || null);
                }}
              >
                <Input
                  aria-label="Coupon code"
                  placeholder="Coupon code"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                  className="uppercase"
                />
                <Button type="submit" variant="outline" loading={quote.isPending && !!couponInput}>
                  Apply
                </Button>
              </form>
              {data.couponError && couponCode && (
                <p className="text-xs text-red-700">{data.couponError}</p>
              )}
              <OrderTotals
                subtotal={data.subtotal}
                discountTotal={data.discountTotal}
                deliveryCharge={data.deliveryCharge}
                grandTotal={data.grandTotal}
                couponCode={data.coupon?.code}
                deliveryPending={!city}
              />
              {blockingIssue && (
                <Alert tone="warning">
                  Some items need attention.{' '}
                  <Link to="/cart" className="underline">
                    Update your cart
                  </Link>
                  .
                </Alert>
              )}
              {place.isError && <Alert tone="error">{checkoutError(place.error)}</Alert>}
              <Button
                size="lg"
                className="w-full"
                disabled={!canSubmit || (!!couponCode && !!data.couponError)}
                loading={place.isPending}
                onClick={() => void submit()}
              >
                Place order · {formatMoney(data.grandTotal)}
              </Button>
              <p className="text-xs text-charcoal-700">
                Every perfume is made to order. Prices are confirmed by our system when you place
                the order.
              </p>
            </>
          )}
        </aside>
      </div>
    </div>
  );
}

function useDebounced<T>(value: T, ms: number): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}
