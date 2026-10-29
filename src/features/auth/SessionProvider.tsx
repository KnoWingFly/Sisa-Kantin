import type { Session } from '@supabase/supabase-js';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PropsWithChildren,
} from 'react';

import i18n, { isAppLanguage, setAppLanguage } from '@/i18n';
import { supabase } from '@/lib/supabase';
import { fetchProfile, profileQueryKey, type Profile } from '@/features/profile/api';

type SessionContextValue = {
  session: Session | null;
  profile: Profile | null;
  /** True until the stored session (and, if signed in, the profile) has loaded. */
  isLoading: boolean;
  profileError: Error | null;
  refetchProfile: () => void;
  signOut: () => Promise<void>;
  /** True when the session ended without the user signing out (e.g. it expired). */
  sessionExpired: boolean;
};

const SessionContext = createContext<SessionContextValue | null>(null);

export function useSession(): SessionContextValue {
  const value = use(SessionContext);
  if (!value) throw new Error('useSession must be used inside <SessionProvider>');
  return value;
}

/** Safe outside the provider (returns false), so the sign-in screen stays testable alone. */
export function useSessionExpired(): boolean {
  return use(SessionContext)?.sessionExpired ?? false;
}

export function SessionProvider({ children }: PropsWithChildren) {
  const queryClient = useQueryClient();
  const [session, setSession] = useState<Session | null>(null);
  const [sessionLoading, setSessionLoading] = useState(true);
  const [sessionExpired, setSessionExpired] = useState(false);
  const signingOut = useRef(false);
  const hadSession = useRef(false);
  const lastUserId = useRef<string | null>(null);

  useEffect(() => {
    let active = true;
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!active) return;
        hadSession.current = data.session !== null;
        lastUserId.current = data.session?.user.id ?? null;
        setSession(data.session);
      })
      .catch(() => {
        if (active) setSession(null);
      })
      .finally(() => {
        if (active) setSessionLoading(false);
      });

    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      // Signed out without pressing "Sign out": the refresh token expired or was revoked.
      if (event === 'SIGNED_OUT' && hadSession.current && !signingOut.current) {
        setSessionExpired(true);
      }
      if (event === 'SIGNED_IN') setSessionExpired(false);
      // A different account (e.g. signed in from another tab) must never see cached data.
      const nextUser = next?.user.id ?? null;
      if (lastUserId.current && nextUser && nextUser !== lastUserId.current) queryClient.clear();
      lastUserId.current = nextUser ?? lastUserId.current;
      hadSession.current = next !== null;
      setSession(next);
      if (event === 'SIGNED_OUT') {
        signingOut.current = false;
        // Nothing from the previous account may stay in the cache.
        queryClient.clear();
      }
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, [queryClient]);

  const userId = session?.user.id ?? null;
  const profileQuery = useQuery({
    queryKey: profileQueryKey(userId ?? 'anonymous'),
    queryFn: () => fetchProfile(userId as string),
    enabled: userId !== null,
  });

  // The account's saved language wins over the device default after sign-in.
  const preferred = profileQuery.data?.preferred_language;
  useEffect(() => {
    if (isAppLanguage(preferred) && preferred !== i18n.language) {
      void setAppLanguage(preferred);
    }
  }, [preferred]);

  const signOut = useCallback(async () => {
    signingOut.current = true;
    await supabase.auth.signOut();
    queryClient.clear();
  }, [queryClient]);

  const { refetch } = profileQuery;
  const refetchProfile = useCallback(() => {
    void refetch();
  }, [refetch]);

  const value = useMemo<SessionContextValue>(
    () => ({
      session,
      profile: userId ? (profileQuery.data ?? null) : null,
      isLoading: sessionLoading || (userId !== null && profileQuery.isPending),
      profileError: userId ? profileQuery.error : null,
      refetchProfile,
      signOut,
      sessionExpired,
    }),
    [
      sessionExpired,
      session,
      userId,
      profileQuery.data,
      profileQuery.isPending,
      profileQuery.error,
      sessionLoading,
      refetchProfile,
      signOut,
    ],
  );

  return <SessionContext value={value}>{children}</SessionContext>;
}
