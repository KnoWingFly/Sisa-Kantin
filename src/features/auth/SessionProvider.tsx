import type { Session } from '@supabase/supabase-js';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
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
};

const SessionContext = createContext<SessionContextValue | null>(null);

export function useSession(): SessionContextValue {
  const value = use(SessionContext);
  if (!value) throw new Error('useSession must be used inside <SessionProvider>');
  return value;
}

export function SessionProvider({ children }: PropsWithChildren) {
  const queryClient = useQueryClient();
  const [session, setSession] = useState<Session | null>(null);
  const [sessionLoading, setSessionLoading] = useState(true);

  useEffect(() => {
    let active = true;
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (active) setSession(data.session);
      })
      .catch(() => {
        if (active) setSession(null);
      })
      .finally(() => {
        if (active) setSessionLoading(false);
      });

    const { data } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);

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
    }),
    [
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
