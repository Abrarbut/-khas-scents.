import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { addressSchema, type AddressInput } from '@khas/shared';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { Input, Textarea } from '@/components/ui/Input';
import type { z } from 'zod';

type FormValues = z.input<typeof addressSchema>;

interface Props {
  initial?: Partial<AddressInput>;
  submitLabel?: string;
  pending?: boolean;
  error?: string;
  onSubmit: (values: AddressInput) => void;
  onCancel?: () => void;
}

export function AddressForm({
  initial,
  submitLabel = 'Save address',
  pending,
  error,
  onSubmit,
  onCancel,
}: Props) {
  const { register, handleSubmit, formState } = useForm<FormValues, unknown, AddressInput>({
    resolver: zodResolver(addressSchema),
    defaultValues: {
      label: initial?.label ?? '',
      recipientName: initial?.recipientName ?? '',
      phone: initial?.phone ?? '',
      line1: initial?.line1 ?? '',
      line2: initial?.line2 ?? '',
      city: initial?.city ?? '',
      postalCode: initial?.postalCode ?? '',
      instructions: initial?.instructions ?? '',
      isDefault: initial?.isDefault ?? false,
    },
  });
  const e = formState.errors;
  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-4 sm:grid-cols-2">
      {error && (
        <Alert tone="error" className="sm:col-span-2">
          {error}
        </Alert>
      )}
      <Field label="Recipient name" error={e.recipientName?.message} required>
        <Input autoComplete="name" {...register('recipientName')} />
      </Field>
      <Field label="Phone" error={e.phone?.message} required>
        <Input type="tel" autoComplete="tel" {...register('phone')} />
      </Field>
      <div className="sm:col-span-2">
        <Field label="Address" error={e.line1?.message} required>
          <Input autoComplete="address-line1" {...register('line1')} />
        </Field>
      </div>
      <div className="sm:col-span-2">
        <Field label="Address line 2" error={e.line2?.message}>
          <Input autoComplete="address-line2" {...register('line2')} />
        </Field>
      </div>
      <Field label="City" error={e.city?.message} required>
        <Input autoComplete="address-level2" {...register('city')} />
      </Field>
      <Field label="Postal code" error={e.postalCode?.message}>
        <Input autoComplete="postal-code" {...register('postalCode')} />
      </Field>
      <div className="sm:col-span-2">
        <Field label="Delivery instructions" error={e.instructions?.message}>
          <Textarea {...register('instructions')} />
        </Field>
      </div>
      <Field label="Label (e.g. Home, Office)" error={e.label?.message}>
        <Input {...register('label')} />
      </Field>
      <label className="flex items-center gap-2 self-end text-sm">
        <input type="checkbox" className="accent-gold-600" {...register('isDefault')} /> Default
        address
      </label>
      <div className="flex gap-3 sm:col-span-2">
        <Button type="submit" loading={pending}>
          {submitLabel}
        </Button>
        {onCancel && (
          <Button type="button" variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}
