import type { Database } from '@/lib/database.types';
import { supabase } from '@/lib/supabase';

import type { LogEntry } from './dailyLogLogic';

export type MenuItem = Pick<
  Database['public']['Tables']['menu_items']['Row'],
  'id' | 'name' | 'normal_price' | 'category' | 'is_active' | 'photo_path' | 'description'
>;
export type MenuItemInput = Pick<
  MenuItem,
  'name' | 'normal_price' | 'category' | 'is_active' | 'photo_path' | 'description'
>;
export type TodayLog = { menu_item_id: string; produced: number; sold: number; leftover: number };
export type TodaySummary =
  Database['public']['Functions']['get_canteen_today_summary']['Returns'][number];
export type PickupResult = Database['public']['Functions']['confirm_pickup']['Returns'][number];

export type CanteenListing = {
  id: string;
  title: string;
  quantity_total: number;
  quantity_available: number;
  discount_price: number;
  pickup_deadline: string;
  status: Database['public']['Enums']['listing_status'];
  is_simulated: boolean;
  photo_path: string | null;
};

export type IncomingOrder = {
  id: string;
  quantity: number;
  unit_discount_price: number;
  created_at: string;
  listings: { title: string; pickup_deadline: string };
};

export const canteenKeys = {
  menu: ['canteen', 'menu'] as const,
  todayLogs: (date: string) => ['canteen', 'logs', date] as const,
  summary: ['canteen', 'summary'] as const,
  listings: ['canteen', 'listings'] as const,
  incoming: ['canteen', 'incoming'] as const,
};

/** Calendar date in Asia/Jakarta as YYYY-MM-DD. */
export function todayJakarta(nowMs: number = Date.now()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(nowMs));
}

/** RLS limits staff to their own canteen; canteenId keeps active items of other canteens out. */
export async function fetchMenu(canteenId: string): Promise<MenuItem[]> {
  const { data, error } = await supabase
    .from('menu_items')
    .select('id, name, normal_price, category, is_active, photo_path, description')
    .eq('canteen_id', canteenId)
    .order('is_active', { ascending: false })
    .order('name');
  if (error) throw error;
  return data;
}

export async function createMenuItem(canteenId: string, input: MenuItemInput): Promise<void> {
  const { error } = await supabase.from('menu_items').insert({ canteen_id: canteenId, ...input });
  if (error) throw error;
}

export async function updateMenuItem(id: string, input: MenuItemInput): Promise<void> {
  const { error } = await supabase.from('menu_items').update(input).eq('id', id);
  if (error) throw error;
}

/** The inline active switch on the menu list. */
export async function setMenuItemActive(id: string, isActive: boolean): Promise<void> {
  const { error } = await supabase.from('menu_items').update({ is_active: isActive }).eq('id', id);
  if (error) throw error;
}

export async function fetchLogs(canteenId: string, date: string): Promise<TodayLog[]> {
  const { data, error } = await supabase
    .from('daily_logs')
    .select('menu_item_id, produced, sold, leftover, menu_items!inner(canteen_id)')
    .eq('log_date', date)
    .eq('menu_items.canteen_id', canteenId);
  if (error) throw error;
  return data.map(({ menu_item_id, produced, sold, leftover }) => ({
    menu_item_id,
    produced,
    sold,
    leftover,
  }));
}

export async function saveLogs(date: string, entries: LogEntry[]): Promise<number> {
  const { data, error } = await supabase.rpc('upsert_daily_logs', {
    p_log_date: date,
    p_entries: entries,
  });
  if (error) throw error;
  return data;
}

export async function confirmPickup(code: string): Promise<PickupResult> {
  const { data, error } = await supabase.rpc('confirm_pickup', { p_code: code });
  if (error) throw error;
  const row = data[0];
  if (!row) throw new Error('UNKNOWN');
  return row;
}

export async function fetchTodaySummary(): Promise<TodaySummary | null> {
  const { data, error } = await supabase.rpc('get_canteen_today_summary');
  if (error) throw error;
  return data[0] ?? null;
}

export async function fetchCanteenListings(canteenId: string): Promise<CanteenListing[]> {
  const { data, error } = await supabase
    .from('listings')
    .select(
      'id, title, quantity_total, quantity_available, discount_price, pickup_deadline, status, is_simulated, photo_path',
    )
    .eq('canteen_id', canteenId)
    .in('status', ['active', 'draft'])
    .gt('pickup_deadline', new Date().toISOString())
    .order('pickup_deadline');
  if (error) throw error;
  return data;
}

/** Reserved orders on the canteen's listings. The pickup code is never selectable here. */
export async function fetchIncomingOrders(canteenId: string): Promise<IncomingOrder[]> {
  const { data, error } = await supabase
    .from('orders')
    .select(
      'id, quantity, unit_discount_price, created_at, listings!inner(title, pickup_deadline, canteen_id)',
    )
    .eq('status', 'reserved')
    .eq('listings.canteen_id', canteenId)
    .gt('listings.pickup_deadline', new Date().toISOString())
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) throw error;
  return data.map(({ listings, ...rest }) => ({
    ...rest,
    listings: { title: listings.title, pickup_deadline: listings.pickup_deadline },
  }));
}

export async function createListing(input: {
  menuItemId: string;
  quantity: number;
  discountPrice: number;
  deadline: Date;
  title: string;
  /** Prefilled from the menu item; '' clears it. The photo always comes from the menu item. */
  description: string;
}): Promise<string> {
  const { data, error } = await supabase.rpc('create_listing', {
    p_menu_item_id: input.menuItemId,
    p_quantity: input.quantity,
    p_discount_price: input.discountPrice,
    p_pickup_deadline: input.deadline.toISOString(),
    p_title: input.title || undefined,
    p_description: input.description,
  });
  if (error) throw error;
  return data;
}
