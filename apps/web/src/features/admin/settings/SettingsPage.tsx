import { useState } from 'react';
import { PAYMENT_METHOD_LABELS, PAYMENT_METHODS, type PaymentMethod } from '@khas/shared';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { Spinner } from '@/components/ui/Spinner';
import { ApiClientError } from '@/lib/api';
import { AdminPageHeader } from '../AdminLayout';
import { useSaveSettings, useStoreSettings, type StoreSettings } from './api';

const errorText = (e: unknown) =>
  e instanceof ApiClientError ? e.message : 'Something went wrong.';

function SettingsForm({ initial }: { initial: StoreSettings }) {
  const save = useSaveSettings();
  const [s, setS] = useState(initial);
  const text = (
    k:
      | 'store.name'
      | 'contact.phone'
      | 'contact.whatsapp'
      | 'contact.email'
      | 'contact.address'
      | 'social.instagram'
      | 'social.facebook'
      | 'social.tiktok',
  ) => ({
    value: s[k],
    onChange: (e: { target: { value: string } }) => setS({ ...s, [k]: e.target.value }),
  });
  const bank = s['payments.bankDetails'];
  const setBank = (k: keyof typeof bank, v: string) =>
    setS({ ...s, 'payments.bankDetails': { ...bank, [k]: v } });
  const togglePayment = (m: PaymentMethod, on: boolean) =>
    setS({
      ...s,
      'payments.enabled': on
        ? [...new Set([...s['payments.enabled'], m])]
        : s['payments.enabled'].filter((x) => x !== m),
    });

  return (
    <form
      className="space-y-8"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate(s);
      }}
    >
      <section
        aria-labelledby="contact-heading"
        className="grid gap-4 border border-beige-300 bg-white p-4 sm:grid-cols-2"
      >
        <h2 id="contact-heading" className="text-xl sm:col-span-2">
          Store and contact
        </h2>
        <Field label="Store name">
          <Input {...text('store.name')} />
        </Field>
        <Field label="Phone">
          <Input type="tel" {...text('contact.phone')} />
        </Field>
        <Field label="WhatsApp number" hint="International format without +, e.g. 923001234567">
          <Input inputMode="numeric" {...text('contact.whatsapp')} />
        </Field>
        <Field label="Email">
          <Input type="email" {...text('contact.email')} />
        </Field>
        <div className="sm:col-span-2">
          <Field label="Address">
            <Input {...text('contact.address')} />
          </Field>
        </div>
        <Field label="Instagram URL">
          <Input type="url" {...text('social.instagram')} />
        </Field>
        <Field label="Facebook URL">
          <Input type="url" {...text('social.facebook')} />
        </Field>
        <Field label="TikTok URL">
          <Input type="url" {...text('social.tiktok')} />
        </Field>
      </section>

      <section
        aria-labelledby="payments-heading"
        className="grid gap-4 border border-beige-300 bg-white p-4 sm:grid-cols-2"
      >
        <h2 id="payments-heading" className="text-xl sm:col-span-2">
          Payments
        </h2>
        <fieldset className="flex gap-6 text-sm sm:col-span-2">
          <legend className="sr-only">Enabled payment methods</legend>
          {PAYMENT_METHODS.map((m) => (
            <label key={m} className="flex items-center gap-2">
              <input
                type="checkbox"
                className="accent-gold-600"
                checked={s['payments.enabled'].includes(m)}
                onChange={(e) => togglePayment(m, e.target.checked)}
              />
              {PAYMENT_METHOD_LABELS[m]}
            </label>
          ))}
        </fieldset>
        <Field label="Bank name">
          <Input value={bank.bankName} onChange={(e) => setBank('bankName', e.target.value)} />
        </Field>
        <Field label="Account title">
          <Input
            value={bank.accountTitle}
            onChange={(e) => setBank('accountTitle', e.target.value)}
          />
        </Field>
        <Field label="Account number">
          <Input
            value={bank.accountNumber}
            onChange={(e) => setBank('accountNumber', e.target.value)}
          />
        </Field>
        <Field label="IBAN">
          <Input value={bank.iban} onChange={(e) => setBank('iban', e.target.value)} />
        </Field>
        <Field label="Max pending COD orders per customer">
          <Input
            type="number"
            min={1}
            max={50}
            value={s['orders.maxPendingCodPerCustomer']}
            onChange={(e) =>
              setS({ ...s, 'orders.maxPendingCodPerCustomer': Number(e.target.value) })
            }
          />
        </Field>
        {s['payments.enabled'].includes('bank_transfer') && !bank.accountNumber && (
          <Alert tone="warning" className="sm:col-span-2">
            Bank transfer is enabled but no account number is set — customers will be asked to
            contact you.
          </Alert>
        )}
      </section>

      {save.isError && <Alert tone="error">{errorText(save.error)}</Alert>}
      <div className="flex items-center gap-3">
        <Button
          type="submit"
          loading={save.isPending}
          disabled={s['payments.enabled'].length === 0}
        >
          Save settings
        </Button>
        {save.isSuccess && <span className="text-xs text-emerald-800">Saved</span>}
      </div>
    </form>
  );
}

export function SettingsPage() {
  const { data, isLoading, isError } = useStoreSettings();
  return (
    <div>
      <AdminPageHeader title="Settings" />
      {isLoading && <Spinner label="Loading settings" />}
      {isError && <Alert tone="error">Could not load settings.</Alert>}
      {data && <SettingsForm initial={data} />}
    </div>
  );
}
