import type { Database } from '@/lib/database.types';
import { jakartaDate } from '@/lib/format';
import { supabase } from '@/lib/supabase';

import type { LogEntry } from './dailyLogLogic';

export type MenuItem = Pick<
  Database['public']['Tables']['menu_items']['Row'],
  | 'id'
  | 'name'
  | 'normal_price'
  | 'category'
  | 'category_id'
  | 'shelf_life_hours'
  | 'is_active'
  | 'photo_path'
  | 'description'
>;
/** The category text is derived from category_id by the database. */
export type MenuItemInput = Pick<
  MenuItem,
  | 'name'
  | 'normal_price'
  | 'category_id'
  | 'shelf_life_hours'
  | 'is_active'
  | 'photo_path'
  | 'description'
>;
export type MenuCategory = Database['public']['Functions']['canteen_categories']['Returns'][number];
export type CanteenListing =
  Database['public']['Functions']['canteen_list_listings']['Returns'][number];
export type ListingFilter = 'active' | 'history';
export type PickupHistoryRow =
  Database['public']['Functions']['canteen_pickup_history']['Returns'][number];
export type TodayLog = {
  menu_item_id: string;
  produced: number;
  sold: number;
  picked_up: number;
  leftover: number;
};
export type TodaySummary =
  Database['public']['Functions']['get_canteen_today_summary']['Returns'][number];
export type PickupResult = Database['public']['Functions']['confirm_pickup']['Returns'][number];

export type PickupPreview = Database['public']['Functions']['preview_pickup']['Returns'][number];
export type OrderStatus = Database['public']['Enums']['order_status'];

export type CanteenInfo = { id: string; name: string; location: string };

/** An order on one of the canteen's listings. The pickup code and the student are not readable here. */
export type CanteenOrder = {
  id: string;
  quantity: number;
  unit_discount_price: number;
  status: OrderStatus;
  created_at: string;
  picked_up_at: string | null;
  listings: { title: string; pickup_deadline: string; photo_path: string | null };
};

export type StoredPrediction = { menu_item_id: string; suggested_discount_percent: number };

export const canteenKeys = {
  menu: ['canteen', 'menu'] as const,
  todayLogs: (date: string) => ['canteen', 'logs', date] as const,
  summary: ['canteen', 'summary'] as const,
  info: ['canteen', 'info'] as const,
  orders: ['canteen', 'orders'] as const,
  stored: ['canteen', 'stored-predictions'] as const,
  categories: ['canteen', 'categories'] as const,
  listings: (filter: ListingFilter) => ['canteen', 'listings', filter] as const,
  history: (range: string) => ['canteen', 'pickup-history', range] as const,
};

const MENU_COLUMNS =
  'id, name, normal_price, category, category_id, shelf_life_hours, is_active, photo_path, description';

/** Calendar date in Asia/Jakarta as YYYY-MM-DD. */
export function todayJakarta(nowMs: number = Date.now()): string {
  return jakartaDate(nowMs);
}

/** RLS limits staff to their own canteen; canteenId keeps active items of other canteens out. */
export async function fetchMenu(canteenId: string): Promise<MenuItem[]> {
  const { data, error } = await supabase
    .from('menu_items')
    .select(MENU_COLUMNS)
    .eq('canteen_id', canteenId)
    .is('deleted_at', null)
    .order('is_active', { ascending: false })
    .order('name');
  if (error) throw error;
  return data;
}

export async function fetchMenuItem(id: string): Promise<MenuItem> {
  const { data, error } = await supabase
    .from('menu_items')
    .select(MENU_COLUMNS)
    .eq('id', id)
    .is('deleted_at', null)
    .single();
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

/** Soft delete (MENU_HAS_ACTIVE_LISTING while an open offer uses it). History rows stay. */
export async function deleteMenuItem(id: string): Promise<void> {
  const { error } = await supabase.rpc('delete_menu_item', { p_menu_item_id: id });
  if (error) throw error;
}

export async function fetchCategories(): Promise<MenuCategory[]> {
  const { data, error } = await supabase.rpc('canteen_categories');
  if (error) throw error;
  return data;
}

export async function addCategory(name: string): Promise<string> {
  const { data, error } = await supabase.rpc('add_menu_category', { p_name: name });
  if (error) throw error;
  return data;
}

export async function deleteCategory(id: string): Promise<void> {
  const { error } = await supabase.rpc('delete_menu_category', { p_category_id: id });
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
    .select('menu_item_id, produced, sold, picked_up, leftover, menu_items!inner(canteen_id)')
    .eq('log_date', date)
    .eq('menu_items.canteen_id', canteenId);
  if (error) throw error;
  return data.map(({ menu_item_id, produced, sold, picked_up, leftover }) => ({
    menu_item_id,
    produced,
    sold,
    picked_up,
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

/** The caller's own canteen (name and location only: the login id is not readable). */
export async function fetchCanteen(canteenId: string): Promise<CanteenInfo> {
  const { data, error } = await supabase
    .from('canteens')
    .select('id, name, location')
    .eq('id', canteenId)
    .single();
  if (error) throw error;
  return data;
}

/** Latest 100 orders on the canteen's listings, newest first (RLS limits staff to their own). */
export async function fetchCanteenOrders(canteenId: string): Promise<CanteenOrder[]> {
  const { data, error } = await supabase
    .from('orders')
    .select(
      'id, quantity, unit_discount_price, status, created_at, picked_up_at, listings!inner(title, pickup_deadline, photo_path, canteen_id)',
    )
    .eq('listings.canteen_id', canteenId)
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) throw error;
  return data.map(({ listings, ...rest }) => ({
    ...rest,
    listings: {
      title: listings.title,
      pickup_deadline: listings.pickup_deadline,
      photo_path: listings.photo_path,
    },
  }));
}

/** Read-only look at an order before handing the food over (same checks as confirm_pickup). */
export async function previewPickup(code: string): Promise<PickupPreview> {
  const { data, error } = await supabase.rpc('preview_pickup', { p_code: code });
  if (error) throw error;
  const row = data[0];
  if (!row) throw new Error('UNKNOWN');
  return row;
}

/** The stored suggested discount per menu item (newest target date wins). */
export async function fetchStoredPredictions(): Promise<StoredPrediction[]> {
  const { data, error } = await supabase
    .from('predictions')
    .select('menu_item_id, suggested_discount_percent, target_date')
    .order('target_date', { ascending: false })
    .limit(400);
  if (error) throw error;
  const seen = new Set<string>();
  const out: StoredPrediction[] = [];
  for (const row of data) {
    if (seen.has(row.menu_item_id)) continue;
    seen.add(row.menu_item_id);
    out.push({
      menu_item_id: row.menu_item_id,
      suggested_discount_percent: row.suggested_discount_percent,
    });
  }
  return out;
}

export async function createListing(input: {
  menuItemId: string;
  quantity: number;
  discountPrice: number;
  deadline: Date;
  title: string;
  /** Prefilled from the menu item; '' clears it. The photo always comes from the menu item. */
  description: string;
  cookedAt: Date;
  consumeBy: Date;
}): Promise<string> {
  const { data, error } = await supabase.rpc('create_listing', {
    p_menu_item_id: input.menuItemId,
    p_quantity: input.quantity,
    p_discount_price: input.discountPrice,
    p_pickup_deadline: input.deadline.toISOString(),
    p_title: input.title || undefined,
    p_description: input.description,
    p_cooked_at: input.cookedAt.toISOString(),
    p_consume_by: input.consumeBy.toISOString(),
  });
  if (error) throw error;
  return data;
}

export type BulkListingInput = {
  menuItemId: string;
  quantity: number;
  discountPrice: number;
  deadline: Date;
  cookedAt: Date;
  consumeBy: Date;
};

/**
 * Publishes several offers in one transaction (create_listings_bulk): all or none. On failure the
 * error keeps its stable code and hint; `details` holds the failing item's position.
 */
export async function createListingsBulk(items: BulkListingInput[]): Promise<string[]> {
  const { data, error } = await supabase.rpc('create_listings_bulk', {
    p_items: items.map((item) => ({
      menu_item_id: item.menuItemId,
      quantity: item.quantity,
      discount_price: item.discountPrice,
      pickup_deadline: item.deadline.toISOString(),
      cooked_at: item.cookedAt.toISOString(),
      consume_by: item.consumeBy.toISOString(),
    })),
  });
  if (error) throw error;
  return data;
}

/** Position of the failing item in a create_listings_bulk error, if the server named one. */
export function bulkErrorIndex(error: unknown): number | null {
  if (typeof error !== 'object' || error === null || !('details' in error)) return null;
  const details = (error as { details: unknown }).details;
  return typeof details === 'string' && /^\d+$/.test(details) ? Number(details) : null;
}

export async function fetchCanteenListings(filter: ListingFilter): Promise<CanteenListing[]> {
  const { data, error } = await supabase.rpc('canteen_list_listings', { p_filter: filter });
  if (error) throw error;
  return data;
}

export async function updateListing(input: {
  id: string;
  discountPrice: number;
  quantityTotal: number;
  deadline: Date;
  cookedAt: Date;
  consumeBy: Date;
}): Promise<void> {
  const { error } = await supabase.rpc('update_listing', {
    p_listing_id: input.id,
    p_discount_price: input.discountPrice,
    p_quantity_total: input.quantityTotal,
    p_pickup_deadline: input.deadline.toISOString(),
    p_cooked_at: input.cookedAt.toISOString(),
    p_consume_by: input.consumeBy.toISOString(),
  });
  if (error) throw error;
}

/** 'deleted' when the offer never had an order, else 'cancelled' (reserved students notified). */
export async function removeListing(id: string): Promise<'deleted' | 'cancelled'> {
  const { data, error } = await supabase.rpc('remove_listing', { p_listing_id: id });
  if (error) throw error;
  return data === 'deleted' ? 'deleted' : 'cancelled';
}

export const PICKUP_HISTORY_PAGE = 20;

/** Finished orders since `since`, newest first; `before` pages further back. */
export async function fetchPickupHistory(
  since: Date,
  before: string | null,
): Promise<PickupHistoryRow[]> {
  const { data, error } = await supabase.rpc('canteen_pickup_history', {
    p_since: since.toISOString(),
    p_limit: PICKUP_HISTORY_PAGE,
    p_before: before ?? undefined,
  });
  if (error) throw error;
  return data;
}

export type RecentLog = {
  menu_item_id: string;
  log_date: string;
  produced: number;
  sold: number;
  leftover: number;
};

/** The last `days` daily logs per menu item (newest first), for the forecast history. */
export async function fetchRecentLogs(
  menuItemIds: string[],
  days: number,
): Promise<Map<string, RecentLog[]>> {
  const out = new Map<string, RecentLog[]>();
  if (menuItemIds.length === 0) return out;
  const { data, error } = await supabase
    .from('daily_logs')
    .select('menu_item_id, log_date, produced, sold, leftover')
    .in('menu_item_id', menuItemIds)
    .order('log_date', { ascending: false })
    .limit(menuItemIds.length * days);
  if (error) throw error;
  for (const row of data) {
    const list = out.get(row.menu_item_id) ?? [];
    if (list.length < days) list.push(row);
    out.set(row.menu_item_id, list);
  }
  return out;
}
