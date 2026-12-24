import type { Session } from '@supabase/supabase-js';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, setTokenGetter } from '@/lib/api';
import { supabase } from '@/lib/supabase';
import type { Me } from './types';

export interface AuthContextValue {
  session: Session | null;
  me: Me | undefined;
  /** True until the initial session (and profile, if signed in) has loaded. */
  loading: boolean;
  isStaff: boolean;
  can: (permission: string) => boolean;
  signOut: () => Promise<void>;
  refreshMe: () => Promise<unknown>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export const meQueryKey = ['me'] as const;

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [session, setSession] = useState<Session | null>(null);
  const [sessionLoaded, setSessionLoaded] = useState(!supabase);

  useEffect(() => {
    if (!supabase) return;
    const client = supabase;
    setTokenGetter(async () => (await client.auth.getSession()).data.session?.access_token ?? null);
    client.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setSessionLoaded(true);
    });
    const { data } = client.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      if (!next) queryClient.removeQueries({ queryKey: meQueryKey });
    });
    return () => data.subscription.unsubscribe();
  }, [queryClient]);

  const meQuery = useQuery({
    queryKey: [...meQueryKey, session?.user.id],
    queryFn: () => api.get<Me>('/me'),
    enabled: !!session,
    staleTime: 5 * 60_000,
  });

  const signOut = useCallback(async () => {
    await supabase?.auth.signOut();
    queryClient.removeQueries({ queryKey: meQueryKey });
    queryClient.removeQueries({ queryKey: ['cart'] });
  }, [queryClient]);

  const value = useMemo<AuthContextValue>(() => {
    const me = session ? meQuery.data : undefined;
    const perms = new Set(me?.permissions ?? []);
    return {
      session,
      me,
      loading: !sessionLoaded || (!!session && meQuery.isLoading),
      isStaff: perms.has('admin:access'),
      can: (p) => perms.has(p),
      signOut,
      refreshMe: () => meQuery.refetch(),
    };
  }, [session, sessionLoaded, meQuery, signOut]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
