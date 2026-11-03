import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { useSession } from '@/features/auth/SessionProvider';
import { supabase } from '@/lib/supabase';

import { notificationKeys } from './api';

/**
 * Keeps the bell badge and the inbox fresh: listens for new notification rows of the signed-in
 * user (RLS limits the stream to their own rows) and refetches. Mounted once per role layout.
 */
export function useNotificationsRealtime(): void {
  const queryClient = useQueryClient();
  const userId = useSession().session?.user.id ?? null;

  useEffect(() => {
    if (!userId) return;
    // Unique topic per mount (see useCanteenRealtime).
    const channel = supabase
      .channel(`notifications:${userId}:${Math.random().toString(36).slice(2)}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${userId}`,
        },
        () => {
          void queryClient.invalidateQueries({ queryKey: notificationKeys.all });
          // A new reservation, cancellation or pickup also changes order lists.
          void queryClient.invalidateQueries({ queryKey: ['orders'] });
          void queryClient.invalidateQueries({ queryKey: ['canteen'] });
          // A bookmarked menu got a new penawaran: refresh menu lists, Favorit and search.
          void queryClient.invalidateQueries({ queryKey: ['canteens'] });
          void queryClient.invalidateQueries({ queryKey: ['bookmarks'] });
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [userId, queryClient]);
}
