import { useEffect, useState } from 'react';
import { Navigate, useSearchParams } from 'react-router';
import { Alert } from '@/components/ui/Alert';
import { Spinner } from '@/components/ui/Spinner';
import { supabase } from '@/lib/supabase';
import { safeNext } from '../redirect';

/** OAuth / email-confirmation landing page (PKCE code exchange). */
export function AuthCallbackPage() {
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'));
  const [state, setState] = useState<'pending' | 'done' | 'error'>(supabase ? 'pending' : 'error');

  useEffect(() => {
    const code = params.get('code');
    if (!supabase) return;
    if (!code) {
      // Implicit/magic-link flows: the session is detected from the URL automatically.
      supabase.auth.getSession().then(({ data }) => setState(data.session ? 'done' : 'error'));
      return;
    }
    supabase.auth
      .exchangeCodeForSession(code)
      .then(({ error }) => setState(error ? 'error' : 'done'));
  }, [params]);

  if (state === 'done') return <Navigate to={next} replace />;
  if (state === 'error')
    return (
      <div className="mx-auto max-w-md px-4 py-16">
        <Alert tone="error" title="Sign-in failed">
          The link may have expired. Please try signing in again.
        </Alert>
      </div>
    );
  return <Spinner label="Signing you in" />;
}
