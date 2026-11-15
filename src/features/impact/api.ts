import type { Database } from '@/lib/database.types';
import { supabase } from '@/lib/supabase';

export type MyImpact = Database['public']['Functions']['get_my_impact']['Returns'][number];
export type WeeklyImpactDay = { day: string; portions: number; rupiah_saved: number };
export type CanteenImpact = Database['public']['Functions']['get_campus_impact']['Returns'][number];

type ImpactOverviewRow =
  Database['public']['Functions']['get_my_impact_overview']['Returns'][number];
export type ImpactOverview = Omit<ImpactOverviewRow, 'first_pickup_at'> & {
  /** Null before the first pickup; the typed RPC row always includes the column. */
  first_pickup_at: string | null;
};

export type WeekImpactRow =
  Database['public']['Functions']['get_my_week_impact']['Returns'][number];
export type CanteenBreakdownRow =
  Database['public']['Functions']['get_my_impact_by_canteen']['Returns'][number];
export type RecentRescue =
  Database['public']['Functions']['get_my_recent_rescues']['Returns'][number];
export type CampusImpactTotals =
  Database['public']['Functions']['get_campus_impact_summary']['Returns'][number];

export const impactKeys = {
  mine: ['impact', 'mine'] as const,
  campus: ['impact', 'campus'] as const,
  weekly: ['impact', 'weekly'] as const,
  overview: ['impact', 'overview'] as const,
  week: ['impact', 'week'] as const,
  byCanteen: ['impact', 'byCanteen'] as const,
  recent: (limit: number) => ['impact', 'recent', limit] as const,
  campusSummary: ['impact', 'campusSummary'] as const,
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

/** All-time totals plus the first pickup and the real weekly goal. */
export async function fetchMyImpactOverview(): Promise<ImpactOverview> {
  const { data, error } = await supabase.rpc('get_my_impact_overview');
  if (error) throw error;
  return (
    data[0] ?? {
      portions_saved: 0,
      rupiah_saved: 0,
      picked_up_orders: 0,
      canteens_helped: 0,
      first_pickup_at: null,
      weekly_goal_portions: 10,
    }
  );
}

/** The current calendar week (Mon–Sun Jakarta), one row per day, oldest first. */
export async function fetchMyWeekImpact(): Promise<WeekImpactRow[]> {
  const { data, error } = await supabase.rpc('get_my_week_impact');
  if (error) throw error;
  return data;
}

export async function fetchMyImpactByCanteen(): Promise<CanteenBreakdownRow[]> {
  const { data, error } = await supabase.rpc('get_my_impact_by_canteen');
  if (error) throw error;
  return data;
}

export async function fetchMyRecentRescues(limit = 5): Promise<RecentRescue[]> {
  const { data, error } = await supabase.rpc('get_my_recent_rescues', { p_limit: limit });
  if (error) throw error;
  return data;
}

/** Aggregate-only campus totals; every signed-in role gets the same numbers. */
export async function fetchCampusImpactSummary(): Promise<CampusImpactTotals> {
  const { data, error } = await supabase.rpc('get_campus_impact_summary');
  if (error) throw error;
  return (
    data[0] ?? { portions_saved: 0, rupiah_saved: 0, students: 0, canteens: 0, portions_30d: 0 }
  );
}

export async function setMyWeeklyGoal(portions: number): Promise<number> {
  const { data, error } = await supabase.rpc('set_my_weekly_goal', { p_portions: portions });
  if (error) throw error;
  return data ?? portions;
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
