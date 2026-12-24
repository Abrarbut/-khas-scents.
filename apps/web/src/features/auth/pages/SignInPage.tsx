import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router';
import type { z } from 'zod';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { supabase } from '@/lib/supabase';
import { AuthCard } from '../AuthCard';
import { GoogleButton } from '../GoogleButton';
import { safeNext } from '../redirect';
import { signInSchema } from '../schemas';
import { useAuth } from '../useAuth';

type Values = z.infer<typeof signInSchema>;

export function SignInPage() {
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'));
  const navigate = useNavigate();
  const { session } = useAuth();
  const [error, setError] = useState<string>();
  const { register, handleSubmit, formState } = useForm<Values>({
    resolver: zodResolver(signInSchema),
  });

  if (session) return <Navigate to={next} replace />;

  const onSubmit = handleSubmit(async (values) => {
    setError(undefined);
    const { error } = await supabase!.auth.signInWithPassword(values);
    // Generic message: do not reveal whether the email exists.
    if (error) return setError('Incorrect email or password.');
    navigate(next, { replace: true });
  });

  return (
    <AuthCard title="Welcome back" subtitle="Sign in to place and track your orders">
      <GoogleButton next={next} />
      <div className="my-6 flex items-center gap-3 text-xs uppercase tracking-widest text-charcoal-700/60">
        <span className="h-px flex-1 bg-beige-300" /> or{' '}
        <span className="h-px flex-1 bg-beige-300" />
      </div>
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {error && <Alert tone="error">{error}</Alert>}
        <Field label="Email" error={formState.errors.email?.message} required>
          <Input type="email" autoComplete="email" {...register('email')} />
        </Field>
        <Field label="Password" error={formState.errors.password?.message} required>
          <Input type="password" autoComplete="current-password" {...register('password')} />
        </Field>
        <div className="text-right text-xs">
          <Link to="/forgot-password" className="underline underline-offset-4 hover:text-gold-700">
            Forgot password?
          </Link>
        </div>
        <Button
          type="submit"
          className="w-full"
          loading={formState.isSubmitting}
          disabled={!supabase}
        >
          Sign in
        </Button>
      </form>
      <p className="mt-6 text-center text-sm">
        New to Khas Scents?{' '}
        <Link
          to={`/sign-up?next=${encodeURIComponent(next)}`}
          className="underline underline-offset-4 hover:text-gold-700"
        >
          Create an account
        </Link>
      </p>
    </AuthCard>
  );
}
