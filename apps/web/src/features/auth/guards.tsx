import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import { Spinner } from '@/components/ui/Spinner';
import { useAuth } from './useAuth';

/** UX-only guard; the API enforces authentication on every protected route. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { session, loading } = useAuth();
  const location = useLocation();
  if (loading) return <Spinner />;
  if (!session) {
    const next = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/sign-in?next=${next}`} replace />;
  }
  return <>{children}</>;
}

/** UX-only guard for the admin area; real authorization happens in the API. */
export function RequireStaff({ children }: { children: ReactNode }) {
  const { session, loading, isStaff } = useAuth();
  const location = useLocation();
  if (loading) return <Spinner />;
  if (!session)
    return <Navigate to={`/sign-in?next=${encodeURIComponent(location.pathname)}`} replace />;
  if (!isStaff) return <Navigate to="/" replace />;
  return <>{children}</>;
}
