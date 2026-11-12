import type { Database } from '@/lib/database.types';
import { supabase } from '@/lib/supabase';

type MyOrderRow = Database['public']['Functions']['get_my_orders']['Returns'][number];
/**
 * Generated RPC row types mark every column non-null. `picked_up_at` is null until pickup;
 * `photo_path` and `category` are nullable on the listing and menu item they snapshot.
 */
export type MyOrder = Omit<MyOrderRow, 'picked_up_at' | 'photo_path' | 'category'> & {
  picked_up_at: string | null;
  photo_path: string | null;
  category: string | null;
};
export type OrderStatus = Database['public']['Enums']['order_status'];
export type ReserveResult = Database['public']['Functions']['reserve_listing']['Returns'][number];

export const MAX_PORTIONS_PER_ORDER = 3;

export const orderKeys = {
  mine: ['orders', 'mine'] as const,
  extras: (ids: string[]) => ['orders', 'extras', ids.join(',')] as const,
};

export async function fetchMyOrders(): Promise<MyOrder[]> {
  const { data, error } = await supabase.rpc('get_my_orders');
  if (error) throw error;
  return data;
}

export async function reserveListing(listingId: string, quantity: number): Promise<ReserveResult> {
  const { data, error } = await supabase.rpc('reserve_listing', {
    p_listing_id: listingId,
    p_quantity: quantity,
  });
  if (error) throw error;
  const row = data[0];
  if (!row) throw new Error('UNKNOWN');
  return row;
}

export async function cancelOrder(orderId: string): Promise<void> {
  const { error } = await supabase.rpc('cancel_order', { p_order_id: orderId });
  if (error) throw error;
}

/** What `get_my_orders` does not return: the photo, the canteen location and the menu category. */
export type OrderExtra = { photo_path: string | null; location: string; category: string };

type ExtraRow = {
  id: string;
  photo_path: string | null;
  canteens: { location: string } | null;
  menu_items: { category: string } | null;
};

/**
 * Photo, location and category per listing id, read under the student's RLS: listings that are no
 * longer visible (closed, expired, inactive canteen) are simply missing and show the placeholder.
 */
export async function fetchOrderExtras(listingIds: string[]): Promise<Record<string, OrderExtra>> {
  if (listingIds.length === 0) return {};
  const { data, error } = await supabase
    .from('listings')
    .select('id, photo_path, canteens(location), menu_items(category)')
    .in('id', listingIds.slice(0, 100))
    .overrideTypes<ExtraRow[], { merge: false }>();
  if (error) throw error;
  return Object.fromEntries(
    data.map((row) => [
      row.id,
      {
        photo_path: row.photo_path,
        location: row.canteens?.location ?? '',
        category: row.menu_items?.category ?? '',
      },
    ]),
  );
}
