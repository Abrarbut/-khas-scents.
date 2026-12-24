import { useState } from 'react';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Spinner } from '@/components/ui/Spinner';
import { useAuth } from '@/features/auth/useAuth';
import { ApiClientError } from '@/lib/api';
import { formatDate, formatMoney } from '@/lib/format';
import { AdminPageHeader } from '../AdminLayout';
import {
  useAdminTestimonials,
  useDeleteTestimonial,
  useSaveTestimonial,
  useCoupons,
  useDeleteCoupon,
  useDeleteDeliveryRule,
  useDeliveryRules,
  useSaveCoupon,
  useSaveDeliveryRule,
  type Coupon,
} from './api';

const MONEY = /^\d{1,10}(\.\d{1,2})?$/;
const errorText = (e: unknown) =>
  e instanceof ApiClientError ? e.message : 'Something went wrong.';
const blankCoupon = {
  code: '',
  type: 'percentage' as Coupon['type'],
  value: '',
  minOrderTotal: '',
  maxDiscount: '',
  expiresAt: '',
  usageLimit: '',
  perUserLimit: '1',
};

function CouponsSection() {
  const { data, isLoading } = useCoupons();
  const save = useSaveCoupon();
  const remove = useDeleteCoupon();
  const [c, setC] = useState(blankCoupon);
  const valid =
    /^[A-Za-z0-9_-]{3,30}$/.test(c.code) &&
    MONEY.test(c.value) &&
    Number(c.value) > 0 &&
    (c.type !== 'percentage' || Number(c.value) <= 100) &&
    (c.minOrderTotal === '' || MONEY.test(c.minOrderTotal)) &&
    (c.maxDiscount === '' || MONEY.test(c.maxDiscount));

  const toggle = (coupon: Coupon) =>
    save.mutate({
      id: coupon.id,
      code: coupon.code,
      description: coupon.description,
      type: coupon.type,
      value: coupon.value,
      minOrderTotal: coupon.minOrderTotal,
      maxDiscount: coupon.maxDiscount,
      startsAt: coupon.startsAt,
      expiresAt: coupon.expiresAt,
      usageLimit: coupon.usageLimit,
      perUserLimit: coupon.perUserLimit,
      isActive: !coupon.isActive,
    });

  return (
    <section
      aria-labelledby="coupons-heading"
      className="space-y-4 border border-beige-300 bg-white p-4"
    >
      <h2 id="coupons-heading" className="text-xl">
        Coupons
      </h2>
      {isLoading && <Spinner label="Loading coupons" />}
      {data && data.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-xs uppercase text-charcoal-700">
              <tr>
                <th className="py-1">Code</th>
                <th className="py-1">Discount</th>
                <th className="py-1">Used</th>
                <th className="py-1">Expires</th>
                <th>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {data.map((x) => (
                <tr key={x.id} className="border-t border-beige-200">
                  <td className="py-2 font-mono">{x.code}</td>
                  <td className="py-2">
                    {x.type === 'percentage' ? `${Number(x.value)}%` : formatMoney(x.value)}
                    {x.minOrderTotal && (
                      <span className="text-xs text-charcoal-700">
                        {' '}
                        · min {formatMoney(x.minOrderTotal)}
                      </span>
                    )}
                    {x.maxDiscount && (
                      <span className="text-xs text-charcoal-700">
                        {' '}
                        · up to {formatMoney(x.maxDiscount)}
                      </span>
                    )}
                  </td>
                  <td className="py-2">
                    {x.usedCount}
                    {x.usageLimit ? ` / ${x.usageLimit}` : ''}
                  </td>
                  <td className="py-2">{x.expiresAt ? formatDate(x.expiresAt) : '—'}</td>
                  <td className="space-x-1 whitespace-nowrap py-2 text-right">
                    <Button size="sm" variant="outline" onClick={() => toggle(x)}>
                      {x.isActive ? 'Deactivate' : 'Activate'}
                    </Button>
                    {x.usedCount === 0 && (
                      <Button size="sm" variant="ghost" onClick={() => remove.mutate(x.id)}>
                        Delete
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {remove.isError && <Alert tone="error">{errorText(remove.error)}</Alert>}
      <form
        className="grid items-end gap-3 sm:grid-cols-4"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate(
            {
              code: c.code,
              description: null,
              type: c.type,
              value: c.value,
              minOrderTotal: c.minOrderTotal || null,
              maxDiscount: c.type === 'percentage' && c.maxDiscount ? c.maxDiscount : null,
              startsAt: null,
              expiresAt: c.expiresAt
                ? new Date(`${c.expiresAt}T23:59:59+05:00`).toISOString()
                : null,
              usageLimit: c.usageLimit ? Number(c.usageLimit) : null,
              perUserLimit: c.perUserLimit ? Number(c.perUserLimit) : null,
              isActive: true,
            },
            { onSuccess: () => setC(blankCoupon) },
          );
        }}
      >
        <Field label="Code">
          <Input
            value={c.code}
            onChange={(e) => setC({ ...c, code: e.target.value.toUpperCase() })}
            className="uppercase"
          />
        </Field>
        <Field label="Type">
          <Select
            value={c.type}
            onChange={(e) => setC({ ...c, type: e.target.value as Coupon['type'] })}
          >
            <option value="percentage">Percentage</option>
            <option value="fixed">Fixed amount</option>
          </Select>
        </Field>
        <Field label={c.type === 'percentage' ? 'Percent off' : 'Amount off (Rs.)'}>
          <Input
            inputMode="decimal"
            value={c.value}
            onChange={(e) => setC({ ...c, value: e.target.value })}
          />
        </Field>
        <Field label="Minimum order (Rs.)">
          <Input
            inputMode="decimal"
            value={c.minOrderTotal}
            onChange={(e) => setC({ ...c, minOrderTotal: e.target.value })}
          />
        </Field>
        {c.type === 'percentage' && (
          <Field label="Maximum discount (Rs.)">
            <Input
              inputMode="decimal"
              value={c.maxDiscount}
              onChange={(e) => setC({ ...c, maxDiscount: e.target.value })}
            />
          </Field>
        )}
        <Field label="Expires on">
          <Input
            type="date"
            value={c.expiresAt}
            onChange={(e) => setC({ ...c, expiresAt: e.target.value })}
          />
        </Field>
        <Field label="Total uses">
          <Input
            inputMode="numeric"
            placeholder="Unlimited"
            value={c.usageLimit}
            onChange={(e) => setC({ ...c, usageLimit: e.target.value })}
          />
        </Field>
        <Field label="Uses per customer">
          <Input
            inputMode="numeric"
            placeholder="Unlimited"
            value={c.perUserLimit}
            onChange={(e) => setC({ ...c, perUserLimit: e.target.value })}
          />
        </Field>
        <Button type="submit" disabled={!valid} loading={save.isPending}>
          Create coupon
        </Button>
        {save.isError && (
          <Alert tone="error" className="sm:col-span-4">
            {errorText(save.error)}
          </Alert>
        )}
      </form>
    </section>
  );
}

function DeliverySection() {
  const { data, isLoading } = useDeliveryRules();
  const save = useSaveDeliveryRule();
  const remove = useDeleteDeliveryRule();
  const [r, setR] = useState({ city: '', charge: '', freeAbove: '' });
  const valid = MONEY.test(r.charge) && (r.freeAbove === '' || MONEY.test(r.freeAbove));
  const hasDefault = data?.some((x) => x.city === null);

  return (
    <section
      aria-labelledby="delivery-heading"
      className="space-y-4 border border-beige-300 bg-white p-4"
    >
      <h2 id="delivery-heading" className="text-xl">
        Delivery charges
      </h2>
      <p className="text-sm text-charcoal-700">
        A city rule overrides the default. With no rules, delivery is free.
      </p>
      {isLoading && <Spinner label="Loading delivery rules" />}
      {data && data.length > 0 && (
        <ul className="divide-y divide-beige-200 text-sm">
          {data.map((x) => (
            <li key={x.id} className="flex items-center justify-between py-2">
              <span>
                <span className="font-medium">{x.city ?? 'Everywhere else (default)'}</span> —{' '}
                {formatMoney(x.charge)}
                {x.freeAbove && (
                  <span className="text-charcoal-700">
                    {' '}
                    · free above {formatMoney(x.freeAbove)}
                  </span>
                )}
                {!x.isActive && <span className="text-charcoal-700"> · off</span>}
              </span>
              <Button size="sm" variant="ghost" onClick={() => remove.mutate(x.id)}>
                Remove
              </Button>
            </li>
          ))}
        </ul>
      )}
      <form
        className="grid items-end gap-3 sm:grid-cols-4"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate(
            {
              city: r.city.trim() || null,
              charge: r.charge,
              freeAbove: r.freeAbove || null,
              isActive: true,
            },
            { onSuccess: () => setR({ city: '', charge: '', freeAbove: '' }) },
          );
        }}
      >
        <Field
          label="City"
          hint={hasDefault ? 'Required: a default rule exists' : 'Leave empty for the default rule'}
        >
          <Input value={r.city} onChange={(e) => setR({ ...r, city: e.target.value })} />
        </Field>
        <Field label="Charge (Rs.)">
          <Input
            inputMode="decimal"
            value={r.charge}
            onChange={(e) => setR({ ...r, charge: e.target.value })}
          />
        </Field>
        <Field label="Free above (Rs.)">
          <Input
            inputMode="decimal"
            value={r.freeAbove}
            onChange={(e) => setR({ ...r, freeAbove: e.target.value })}
          />
        </Field>
        <Button
          type="submit"
          disabled={!valid || (hasDefault && !r.city.trim())}
          loading={save.isPending}
        >
          Add rule
        </Button>
        {(save.isError || remove.isError) && (
          <Alert tone="error" className="sm:col-span-4">
            {errorText(save.error ?? remove.error)}
          </Alert>
        )}
      </form>
    </section>
  );
}

function TestimonialsSection() {
  const { data } = useAdminTestimonials();
  const save = useSaveTestimonial();
  const remove = useDeleteTestimonial();
  const [v, setV] = useState({ authorName: '', quote: '', rating: '' });
  const valid = v.authorName.trim().length >= 2 && v.quote.trim().length >= 5;
  return (
    <section
      aria-labelledby="reviews-heading"
      className="space-y-4 border border-beige-300 bg-white p-4"
    >
      <h2 id="reviews-heading" className="text-xl">
        Customer reviews
      </h2>
      <p className="text-sm text-charcoal-700">
        Add real reviews customers sent you (with their permission). Visible ones appear on the
        homepage.
      </p>
      <ul className="divide-y divide-beige-200 text-sm">
        {data?.map((t) => (
          <li key={t.id} className="flex flex-wrap items-start justify-between gap-2 py-2">
            <span className="max-w-xl">
              “{t.quote}” — <span className="font-medium">{t.authorName}</span>
              {t.rating ? ` · ${t.rating}/5` : ''}
              {!t.isActive && <span className="text-charcoal-700"> · hidden</span>}
            </span>
            <span className="space-x-1 whitespace-nowrap">
              <Button
                size="sm"
                variant="outline"
                onClick={() => save.mutate({ ...t, isActive: !t.isActive })}
              >
                {t.isActive ? 'Hide' : 'Show'}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => remove.mutate(t.id)}>
                Delete
              </Button>
            </span>
          </li>
        ))}
      </ul>
      <form
        className="grid items-end gap-3 sm:grid-cols-[1fr_2fr_auto_auto]"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate(
            {
              authorName: v.authorName.trim(),
              quote: v.quote.trim(),
              rating: v.rating ? Number(v.rating) : null,
              sortOrder: data?.length ?? 0,
              isActive: true,
            },
            { onSuccess: () => setV({ authorName: '', quote: '', rating: '' }) },
          );
        }}
      >
        <Field label="Customer name">
          <Input
            value={v.authorName}
            onChange={(e) => setV({ ...v, authorName: e.target.value })}
          />
        </Field>
        <Field label="Review">
          <Input
            value={v.quote}
            onChange={(e) => setV({ ...v, quote: e.target.value })}
            maxLength={600}
          />
        </Field>
        <Field label="Stars">
          <Select value={v.rating} onChange={(e) => setV({ ...v, rating: e.target.value })}>
            <option value="">—</option>
            {[5, 4, 3, 2, 1].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </Select>
        </Field>
        <Button type="submit" disabled={!valid} loading={save.isPending}>
          Add review
        </Button>
      </form>
      {(save.isError || remove.isError) && (
        <Alert tone="error">{errorText(save.error ?? remove.error)}</Alert>
      )}
    </section>
  );
}

export function PromotionsPage() {
  const { can } = useAuth();
  return (
    <div className="space-y-6">
      <AdminPageHeader title="Promotions" />
      {can('marketing:write') && <CouponsSection />}
      {can('marketing:write') && <TestimonialsSection />}
      {can('settings:write') && <DeliverySection />}
    </div>
  );
}
