import { useQueryClient } from '@tanstack/react-query';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { useCallback, useEffect, useRef } from 'react';

import { supabase } from '@/lib/supabase';

/**
 * Orders are not published to Realtime (they hold pickup codes), so a confirmed pickup is
 * announced on a broadcast topic of the canteen. Every device signed in to the shared canteen
 * account refreshes its Kode history and counts. The message carries no data.
 */
export function usePickupBroadcast(canteenId: string | null): () => void {
  const queryClient = useQueryClient();
  const channelRef = useRef<RealtimeChannel | null>(null);

  useEffect(() => {
    if (!canteenId) return;
    const channel = supabase
      .channel(`canteen-pickups:${canteenId}`, { config: { broadcast: { self: false } } })
      .on('broadcast', { event: 'pickup' }, () => {
        void queryClient.invalidateQueries({ queryKey: ['canteen'] });
      })
      .subscribe();
    channelRef.current = channel;
    return () => {
      channelRef.current = null;
      void supabase.removeChannel(channel);
    };
  }, [canteenId, queryClient]);

  return useCallback(() => {
    void channelRef.current?.send({ type: 'broadcast', event: 'pickup', payload: {} });
  }, []);
}
