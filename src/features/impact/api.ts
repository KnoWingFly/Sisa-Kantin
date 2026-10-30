import type { Database } from '@/lib/database.types';
import { supabase } from '@/lib/supabase';

export type MyImpact = Database['public']['Functions']['get_my_impact']['Returns'][number];
export type WeeklyImpactDay = { day: string; portions: number; rupiah_saved: number };
export type CanteenImpact = Database['public']['Functions']['get_campus_impact']['Returns'][number];

export const impactKeys = {
  mine: ['impact', 'mine'] as const,
  campus: ['impact', 'campus'] as const,
  weekly: ['impact', 'weekly'] as const,
};

export async function fetchMyImpact(): Promise<MyImpact> {
  const { data, error } = await supabase.rpc('get_my_impact');
  if (error) throw error;
  return data[0] ?? { portions_saved: 0, rupiah_saved: 0, picked_up_orders: 0 };
}

/** Portions and rupiah picked up per day for the last 7 days (Jakarta), oldest first, today last. */
export async function fetchMyWeeklyImpact(): Promise<WeeklyImpactDay[]> {
  const { data, error } = await supabase.rpc('get_my_weekly_impact');
  if (error) throw error;
  return data;
}

/** Admin only; the RPC raises NOT_ALLOWED for everyone else. */
export async function fetchCampusImpact(): Promise<CanteenImpact[]> {
  const { data, error } = await supabase.rpc('get_campus_impact', { p_period: 'all' });
  if (error) throw error;
  return data;
}

export function totalsOf(
  rows: CanteenImpact[],
): Pick<CanteenImpact, 'portions_saved' | 'rupiah_saved' | 'picked_up_orders'> {
  return rows.reduce(
    (acc, r) => ({
      portions_saved: acc.portions_saved + r.portions_saved,
      rupiah_saved: acc.rupiah_saved + r.rupiah_saved,
      picked_up_orders: acc.picked_up_orders + r.picked_up_orders,
    }),
    { portions_saved: 0, rupiah_saved: 0, picked_up_orders: 0 },
  );
}
