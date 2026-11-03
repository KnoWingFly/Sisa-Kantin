import { z } from 'zod';

import { menuOfferSchema, toOffer, type MenuOffer } from '@/features/bookmarks/api';
import { supabase } from '@/lib/supabase';

export const SEARCH_PAGE = 20;
export const MENU_PAGE = 30;
/** Same cap as search_canteens (QUERY_TOO_LONG above it). */
export const SEARCH_MAX_LENGTH = 60;
/** Search starts at this many characters. */
export const SEARCH_MIN_LENGTH = 2;

export type CanteenResult = {
  id: string;
  name: string;
  location: string;
  isSimulated: boolean;
  openCount: number;
  /** Up to 3 menu names, only when the match came from menus. */
  matchedMenus: string[];
};

export type CanteenInfo = { id: string; name: string; location: string; isSimulated: boolean };

export type CanteenCategory = { id: string; name: string; slug: string | null };

export type CanteenMenuItem = {
  id: string;
  name: string;
  category: string;
  photoPath: string | null;
  normalPrice: number;
  description: string | null;
  offer: MenuOffer | null;
};

export type SearchFilters = { q: string; categoryId: string | null; favoritesOnly: boolean };

export const studentCanteenKeys = {
  search: (f: SearchFilters) =>
    ['canteens', 'search', f.q, f.categoryId ?? 'all', f.favoritesOnly] as const,
  defaultCategories: ['canteens', 'default-categories'] as const,
  detail: (id: string) => ['canteens', 'detail', id] as const,
  categories: (id: string) => ['canteens', 'categories', id] as const,
  menu: (id: string, categoryId: string | null) =>
    ['canteens', 'menu', id, categoryId ?? 'all'] as const,
};

const name = z.string().max(120);

const resultSchema = z.object({
  id: z.uuid(),
  name,
  location: z.string().max(200),
  is_simulated: z.boolean(),
  open_listing_count: z.number().int().min(0),
  matched_menus: z.array(name).max(3).nullable(),
});

const menuSchema = menuOfferSchema.extend({
  id: z.uuid(),
  name,
  category: z.string().max(60),
  photo_path: z.string().max(300).nullable(),
  normal_price: z.number().int().min(0),
  description: z.string().max(200).nullable(),
});

const categorySchema = z.object({
  id: z.uuid(),
  name: z.string().max(24),
  slug: z.string().max(24).nullable(),
});

export async function searchCanteens(f: SearchFilters, offset: number): Promise<CanteenResult[]> {
  const { data, error } = await supabase.rpc('search_canteens', {
    p_q: f.q || undefined,
    p_category_id: f.categoryId ?? undefined,
    p_favorites_only: f.favoritesOnly,
    p_limit: SEARCH_PAGE,
    p_offset: offset,
  });
  if (error) throw error;
  return z
    .array(resultSchema)
    .parse(data)
    .map((row) => ({
      id: row.id,
      name: row.name,
      location: row.location,
      isSimulated: row.is_simulated,
      openCount: row.open_listing_count,
      matchedMenus: row.matched_menus ?? [],
    }));
}

/**
 * The five default categories (Nasi, Mie, ...) for the Beranda chips. Every canteen has the same
 * five; search_canteens matches a default by its slug in every canteen, so one canteen's ids do.
 */
export async function fetchDefaultCategories(): Promise<CanteenCategory[]> {
  const { data, error } = await supabase
    .from('menu_categories')
    .select('id, name, slug')
    .eq('is_default', true)
    .order('canteen_id')
    .order('created_at')
    .limit(5);
  if (error) throw error;
  const bySlug = new Map<string, CanteenCategory>();
  for (const c of z.array(categorySchema).parse(data)) {
    if (c.slug && !bySlug.has(c.slug)) bySlug.set(c.slug, c);
  }
  return [...bySlug.values()];
}

/** An active canteen (RLS hides inactive ones), or null. */
export async function fetchCanteen(id: string): Promise<CanteenInfo | null> {
  const { data, error } = await supabase
    .from('canteens')
    .select('id, name, location, is_simulated')
    .eq('id', id)
    .eq('is_active', true)
    .maybeSingle();
  if (error) throw error;
  return data
    ? { id: data.id, name: data.name, location: data.location, isSimulated: data.is_simulated }
    : null;
}

/** The canteen's categories: defaults first, then custom ones by name. */
export async function fetchCanteenCategories(canteenId: string): Promise<CanteenCategory[]> {
  const { data, error } = await supabase
    .from('menu_categories')
    .select('id, name, slug')
    .eq('canteen_id', canteenId)
    .order('is_default', { ascending: false })
    .order('created_at')
    .limit(20);
  if (error) throw error;
  return z.array(categorySchema).parse(data);
}

export async function fetchCanteenMenu(
  canteenId: string,
  categoryId: string | null,
  offset: number,
): Promise<CanteenMenuItem[]> {
  const { data, error } = await supabase.rpc('student_canteen_menu', {
    p_canteen_id: canteenId,
    p_category_id: categoryId ?? undefined,
    p_limit: MENU_PAGE,
    p_offset: offset,
  });
  if (error) throw error;
  return z
    .array(menuSchema)
    .parse(data)
    .map((row) => ({
      id: row.id,
      name: row.name,
      category: row.category,
      photoPath: row.photo_path,
      normalPrice: row.normal_price,
      description: row.description,
      offer: toOffer(row),
    }));
}
