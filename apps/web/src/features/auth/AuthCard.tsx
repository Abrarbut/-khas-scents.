import type { ReactNode } from 'react';
import { Alert } from '@/components/ui/Alert';
import { authConfigured } from '@/lib/supabase';

export function AuthCard({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  return (
    <section className="mx-auto w-full max-w-md px-4 py-16">
      <div className="border border-beige-300 bg-cream-50 p-8 shadow-sm">
        <h1 className="text-center text-3xl">{title}</h1>
        {subtitle && <p className="mt-2 text-center text-sm text-charcoal-700">{subtitle}</p>}
        {!authConfigured && (
          <Alert tone="warning" className="mt-6" title="Sign-in is not configured">
            Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to enable accounts.
          </Alert>
        )}
        <div className="mt-8">{children}</div>
      </div>
    </section>
  );
}
