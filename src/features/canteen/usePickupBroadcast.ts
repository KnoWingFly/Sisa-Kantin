import { useQueryClient } from '@tanstack/react-query';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { useCallback, useEffect } from 'react';

import { supabase } from '@/lib/supabase';

type PickupChannelEntry = { channel: RealtimeChannel; subscribers: number };

const pickupChannels = new Map<string, PickupChannelEntry>();

function acquirePickupChannel(
  canteenId: string,
  onPickup: () => void,
): () => void {
  let entry = pickupChannels.get(canteenId);
  if (entry) {
    entry.subscribers += 1;
  } else {
    const channel = supabase
      .channel(`canteen-pickups:${canteenId}`, { config: { broadcast: { self: false } } })
      .on('broadcast', { event: 'pickup' }, onPickup)
      .subscribe();
    entry = { channel, subscribers: 1 };
    pickupChannels.set(canteenId, entry);
  }

  const channelEntry = entry;
  return () => {
    const current = pickupChannels.get(canteenId);
    if (current !== channelEntry) return;
    current.subscribers -= 1;
    if (current.subscribers === 0) {
      pickupChannels.delete(canteenId);
      void supabase.removeChannel(current.channel);
    }
  };
}

/**
 * Orders are not published to Realtime (they hold pickup codes), so a confirmed pickup is
 * announced on one shared broadcast channel per canteen. Kode and Catatan refresh on every
 * signed-in device, and the message carries no order data.
 */
export function usePickupBroadcast(canteenId: string | null): () => void {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!canteenId) return;
    return acquirePickupChannel(canteenId, () => {
      void queryClient.invalidateQueries({ queryKey: ['canteen'] });
    });
  }, [canteenId, queryClient]);

  return useCallback(
    () => {
      const channel = canteenId ? pickupChannels.get(canteenId)?.channel : undefined;
      if (channel) void channel.send({ type: 'broadcast', event: 'pickup', payload: {} });
    },
    [canteenId],
  );
}
