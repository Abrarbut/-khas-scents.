import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, Navigate, useSearchParams } from 'react-router';
import type { z } from 'zod';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { supabase } from '@/lib/supabase';
import { AuthCard } from '../AuthCard';
import { GoogleButton } from '../GoogleButton';
import { callbackUrl, safeNext } from '../redirect';
import { signUpSchema } from '../schemas';
import { useAuth } from '../useAuth';

type Values = z.infer<typeof signUpSchema>;

export function SignUpPage() {
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'));
  const { session } = useAuth();
  const [error, setError] = useState<string>();
  const [sentTo, setSentTo] = useState<string>();
  const { register, handleSubmit, formState } = useForm<Values>({
    resolver: zodResolver(signUpSchema),
  });

  if (session) return <Navigate to={next} replace />;

  const onSubmit = handleSubmit(async ({ fullName, email, password }) => {
    setError(undefined);
    const { error } = await supabase!.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName }, emailRedirectTo: callbackUrl(next) },
    });
    if (error) return setError(error.message);
    setSentTo(email);
  });

  if (sentTo) {
    return (
      <AuthCard title="Check your email">
        <Alert tone="success">
          We sent a confirmation link to <strong>{sentTo}</strong>. Open it to activate your
          account.
        </Alert>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Create your account"
      subtitle="Browse freely — an account is only needed to order"
    >
      <GoogleButton next={next} />
      <div className="my-6 flex items-center gap-3 text-xs uppercase tracking-widest text-charcoal-700/75">
        <span className="h-px flex-1 bg-beige-300" /> or{' '}
        <span className="h-px flex-1 bg-beige-300" />
      </div>
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {error && <Alert tone="error">{error}</Alert>}
        <Field label="Full name" error={formState.errors.fullName?.message} required>
          <Input autoComplete="name" {...register('fullName')} />
        </Field>
        <Field label="Email" error={formState.errors.email?.message} required>
          <Input type="email" autoComplete="email" {...register('email')} />
        </Field>
        <Field
          label="Password"
          error={formState.errors.password?.message}
          hint="At least 8 characters"
          required
        >
          <Input type="password" autoComplete="new-password" {...register('password')} />
        </Field>
        <Field label="Confirm password" error={formState.errors.confirmPassword?.message} required>
          <Input type="password" autoComplete="new-password" {...register('confirmPassword')} />
        </Field>
        <Button
          type="submit"
          className="w-full"
          loading={formState.isSubmitting}
          disabled={!supabase}
        >
          Create account
        </Button>
      </form>
      <p className="mt-6 text-center text-sm">
        Already have an account?{' '}
        <Link
          to={`/sign-in?next=${encodeURIComponent(next)}`}
          className="underline underline-offset-4 hover:text-gold-700"
        >
          Sign in
        </Link>
      </p>
    </AuthCard>
  );
}
