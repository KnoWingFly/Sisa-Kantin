import { supabase } from '@/lib/supabase';

const LISTING_COLUMNS =
  'id, title, description, photo_path, quantity_total, quantity_available, discount_price, pickup_deadline, consume_by, status, is_simulated, canteen_id, menu_item_id, canteens!inner(name, location), menu_items!inner(name, normal_price, category)';

export type Listing = {
  id: string;
  title: string;
  description: string;
  photo_path: string | null;
  quantity_total: number;
  quantity_available: number;
  discount_price: number;
  pickup_deadline: string;
  /** The canteen's own "Habiskan sebelum" time (always set by the database). */
  consume_by: string | null;
  status: 'draft' | 'active' | 'closed' | 'expired';
  is_simulated: boolean;
  canteen_id: string;
  menu_item_id: string;
  canteen_name: string;
  canteen_location: string;
  normal_price: number;
  /** Menu category, for the no-photo placeholder icon. */
  category: string;
};

export type Canteen = { id: string; name: string };

export const listingKeys = {
  all: ['listings'] as const,
  active: (canteenId: string | null) => ['listings', 'active', canteenId ?? 'all'] as const,
  detail: (id: string) => ['listings', 'detail', id] as const,
};

type ListingRow = Omit<
  Listing,
  'canteen_name' | 'canteen_location' | 'normal_price' | 'category'
> & {
  canteens: { name: string; location: string } | null;
  menu_items: { name: string; normal_price: number; category: string } | null;
};

function toListing(row: ListingRow): Listing {
  const { canteens, menu_items, ...rest } = row;
  return {
    ...rest,
    canteen_name: canteens?.name ?? '',
    canteen_location: canteens?.location ?? '',
    normal_price: menu_items?.normal_price ?? 0,
    category: menu_items?.category ?? '',
  };
}

/** Active, not-yet-overdue listings (RLS already hides drafts of other canteens). */
export async function fetchActiveListings(canteenId: string | null): Promise<Listing[]> {
  let query = supabase
    .from('listings')
    .select(LISTING_COLUMNS)
    .eq('status', 'active')
    .gt('pickup_deadline', new Date().toISOString())
    .order('pickup_deadline', { ascending: true })
    .limit(100);
  if (canteenId) query = query.eq('canteen_id', canteenId);
  const { data, error } = await query.overrideTypes<ListingRow[], { merge: false }>();
  if (error) throw error;
  return data.map(toListing);
}

export async function fetchListing(id: string): Promise<Listing | null> {
  const { data, error } = await supabase
    .from('listings')
    .select(LISTING_COLUMNS)
    .eq('id', id)
    .maybeSingle()
    .overrideTypes<ListingRow | null, { merge: false }>();
  if (error) throw error;
  return data ? toListing(data) : null;
}

export async function fetchCanteens(): Promise<Canteen[]> {
  const { data, error } = await supabase
    .from('canteens')
    .select('id, name')
    .eq('is_active', true)
    .order('name');
  if (error) throw error;
  return data;
}

/** Short-lived signed URL for a private listing photo (storage RLS decides access). */
export async function fetchPhotoUrl(path: string): Promise<string | null> {
  const { data, error } = await supabase.storage.from('listing-photos').createSignedUrl(path, 600);
  if (error) return null;
  return data.signedUrl;
}
