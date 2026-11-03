import { z } from 'zod';

import { supabase } from '@/lib/supabase';

/** The open penawaran of a menu (status active, before the deadline, portions left). */
export type MenuOffer = {
  listingId: string;
  price: number;
  remaining: number;
  deadline: string;
};

export type FavoriteMenu = {
  id: string;
  name: string;
  category: string;
  photoPath: string | null;
  normalPrice: number;
  description: string | null;
  canteenId: string;
  canteenName: string;
  offer: MenuOffer | null;
};

export const bookmarkKeys = {
  all: ['bookmarks'] as const,
  ids: ['bookmarks', 'ids'] as const,
  favorites: ['bookmarks', 'favorites'] as const,
};

/** Database text is untrusted: validated and length-capped before display (CLAUDE.md rule 6). */
const offerColumns = {
  listing_id: z.uuid().nullable(),
  listing_price: z.number().int().min(0).nullable(),
  listing_remaining: z.number().int().min(0).nullable(),
  listing_deadline: z.string().max(40).nullable(),
};

export function toOffer(row: {
  listing_id: string | null;
  listing_price: number | null;
  listing_remaining: number | null;
  listing_deadline: string | null;
}): MenuOffer | null {
  if (!row.listing_id || row.listing_price === null || !row.listing_deadline) return null;
  return {
    listingId: row.listing_id,
    price: row.listing_price,
    remaining: row.listing_remaining ?? 0,
    deadline: row.listing_deadline,
  };
}

export const menuOfferSchema = z.object(offerColumns);

const favoriteSchema = z.object({
  id: z.uuid(),
  name: z.string().max(120),
  category: z.string().max(60),
  photo_path: z.string().max(300).nullable(),
  normal_price: z.number().int().min(0),
  description: z.string().max(200).nullable(),
  canteen_id: z.uuid(),
  canteen_name: z.string().max(120),
  ...offerColumns,
});

/** Menu ids the signed-in student has bookmarked (RLS returns only their own rows; max 50 visible). */
export async function fetchBookmarkIds(): Promise<string[]> {
  const { data, error } = await supabase.from('menu_bookmarks').select('menu_item_id').limit(200);
  if (error) throw error;
  return data.map((row) => row.menu_item_id);
}

/** Adds or removes the bookmark; returns the new state. Errors carry stable codes (BOOKMARK_LIMIT). */
export async function toggleBookmark(menuItemId: string): Promise<boolean> {
  const { data, error } = await supabase.rpc('toggle_bookmark', { p_menu_item_id: menuItemId });
  if (error) throw error;
  return data;
}

/** Bookmarked menus that are still visible (not deleted, active canteen). */
export async function fetchFavoriteMenus(): Promise<FavoriteMenu[]> {
  const { data, error } = await supabase.rpc('student_favorite_menus');
  if (error) throw error;
  return z
    .array(favoriteSchema)
    .parse(data)
    .map((row) => ({
      id: row.id,
      name: row.name,
      category: row.category,
      photoPath: row.photo_path,
      normalPrice: row.normal_price,
      description: row.description,
      canteenId: row.canteen_id,
      canteenName: row.canteen_name,
      offer: toOffer(row),
    }));
}
