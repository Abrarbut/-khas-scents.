import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { phoneSchema } from '@khas/shared';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import type { Me } from '@/features/auth/types';
import { useUpdateProfile } from './api';

const schema = z.object({
  fullName: z.string().trim().min(1, 'Enter your name').max(120),
  phone: phoneSchema,
});
type Values = z.infer<typeof schema>;

export function ProfileForm({ me }: { me: Me }) {
  const update = useUpdateProfile();
  const { register, handleSubmit, formState } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { fullName: me.fullName ?? '', phone: me.phone ?? '' },
  });
  return (
    <form onSubmit={handleSubmit((v) => update.mutate(v))} noValidate className="space-y-4">
      {update.isSuccess && <Alert tone="success">Profile saved.</Alert>}
      {update.isError && <Alert tone="error">{update.error.message}</Alert>}
      <Field label="Email">
        <Input value={me.email} disabled readOnly />
      </Field>
      <Field label="Full name" error={formState.errors.fullName?.message} required>
        <Input autoComplete="name" {...register('fullName')} />
      </Field>
      <Field
        label="Phone"
        error={formState.errors.phone?.message}
        hint="Needed for delivery"
        required
      >
        <Input type="tel" autoComplete="tel" placeholder="03xx-xxxxxxx" {...register('phone')} />
      </Field>
      <Button type="submit" loading={update.isPending}>
        Save profile
      </Button>
    </form>
  );
}
