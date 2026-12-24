import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router';
import type { z } from 'zod';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { supabase } from '@/lib/supabase';
import { AuthCard } from '../AuthCard';
import { resetPasswordSchema } from '../schemas';
import { useAuth } from '../useAuth';

type Values = z.infer<typeof resetPasswordSchema>;

/** Reached from the Supabase recovery email; the link signs the user in. */
export function ResetPasswordPage() {
  const { session, loading } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState<string>();
  const { register, handleSubmit, formState } = useForm<Values>({
    resolver: zodResolver(resetPasswordSchema),
  });

  const onSubmit = handleSubmit(async ({ password }) => {
    const { error } = await supabase!.auth.updateUser({ password });
    if (error) return setError(error.message);
    navigate('/account', { replace: true });
  });

  return (
    <AuthCard title="Choose a new password">
      {!loading && !session ? (
        <Alert tone="error">This reset link is invalid or has expired. Request a new one.</Alert>
      ) : (
        <form onSubmit={onSubmit} noValidate className="space-y-4">
          {error && <Alert tone="error">{error}</Alert>}
          <Field label="New password" error={formState.errors.password?.message} required>
            <Input type="password" autoComplete="new-password" {...register('password')} />
          </Field>
          <Field
            label="Confirm password"
            error={formState.errors.confirmPassword?.message}
            required
          >
            <Input type="password" autoComplete="new-password" {...register('confirmPassword')} />
          </Field>
          <Button type="submit" className="w-full" loading={formState.isSubmitting}>
            Update password
          </Button>
        </form>
      )}
    </AuthCard>
  );
}
