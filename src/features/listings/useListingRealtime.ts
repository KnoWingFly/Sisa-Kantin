import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { supabase } from '@/lib/supabase';

import { listingKeys, type Listing } from './api';

type ListingChange = Pick<Listing, 'id' | 'quantity_available' | 'status' | 'pickup_deadline'>;

let channelSeq = 0;

function applyChange(listing: Listing, change: ListingChange): Listing {
  return listing.id === change.id
    ? {
        ...listing,
        quantity_available: change.quantity_available,
        status: change.status,
        pickup_deadline: change.pickup_deadline,
      }
    : listing;
}

/**
 * Streams listing UPDATEs (stock, status) into the React Query cache.
 * Pass a listing id to watch one listing; omit it to watch all visible listings.
 * RLS applies to Realtime, so users only receive rows they may read.
 * The channel is removed on unmount.
 */
export function useListingRealtime(listingId?: string): void {
  const queryClient = useQueryClient();

  useEffect(() => {
    // supabase.channel() reuses an already-subscribed channel with the same topic, and adding
    // callbacks to it throws. Several screens mount this hook, so every instance gets its own.
    channelSeq += 1;
    const channel = supabase
      .channel(`${listingId ? `listing:${listingId}` : 'listings:all'}:${channelSeq}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'listings',
          ...(listingId ? { filter: `id=eq.${listingId}` } : {}),
        },
        (payload) => {
          const change = payload.new as ListingChange;
          queryClient.setQueriesData<Listing[]>({ queryKey: ['listings', 'active'] }, (old) =>
            old?.map((l) => applyChange(l, change)),
          );
          queryClient.setQueryData<Listing | null>(listingKeys.detail(change.id), (old) =>
            old ? applyChange(old, change) : old,
          );
        },
      )
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'listings' }, () => {
        if (!listingId) void queryClient.invalidateQueries({ queryKey: ['listings', 'active'] });
      })
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [listingId, queryClient]);
}
