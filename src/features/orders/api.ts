import type { Database } from '@/lib/database.types';
import { supabase } from '@/lib/supabase';

type MyOrderRow = Database['public']['Functions']['get_my_orders']['Returns'][number];
/** Generated RPC row types mark every column non-null; picked_up_at is null until pickup. */
export type MyOrder = Omit<MyOrderRow, 'picked_up_at'> & { picked_up_at: string | null };
export type OrderStatus = Database['public']['Enums']['order_status'];
export type ReserveResult = Database['public']['Functions']['reserve_listing']['Returns'][number];

export const MAX_PORTIONS_PER_ORDER = 3;

export const orderKeys = {
  mine: ['orders', 'mine'] as const,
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
