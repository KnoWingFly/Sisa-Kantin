import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { supabase } from '@/lib/supabase';

/**
 * Refreshes the dashboard when the canteen's listings change. Every reservation,
 * cancellation and expiry changes listing stock, so this also signals new or
 * cancelled orders (orders themselves are not published: they hold pickup codes).
 * RLS limits the stream to the canteen's own listings. Channel removed on unmount.
 */
export function useCanteenRealtime(canteenId: string | null): void {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!canteenId) return;
    // supabase.channel() returns the existing channel for a topic, and removeChannel is async, so a
    // re-mount (dev StrictMode, navigation) would call .on() on an already subscribed channel.
    // A unique topic per mount avoids reusing it.
    const channel = supabase
      .channel(`canteen:${canteenId}:${Math.random().toString(36).slice(2)}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'listings', filter: `canteen_id=eq.${canteenId}` },
        () => {
          void queryClient.invalidateQueries({ queryKey: ['canteen'] });
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [canteenId, queryClient]);
}
