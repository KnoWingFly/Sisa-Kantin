import { z } from 'zod';

import { supabase } from '@/lib/supabase';

/** Reporting window of the dashboard; sent as `p_period` to get_campus_impact. */
export const PERIODS = ['week', 'month', 'all'] as const;
export type Period = (typeof PERIODS)[number];

export const adminKeys = {
  all: ['admin'] as const,
  impact: (period: Period) => ['admin', 'impact', period] as const,
  canteens: ['admin', 'canteens'] as const,
  canteen: (id: string) => ['admin', 'canteen', id] as const,
  history: (id: string) => ['admin', 'history', id] as const,
  sales: (canteenId: string | null, period: SalesPeriod) =>
    ['admin', 'sales', canteenId ?? 'all', period] as const,
};

/** Sales window; sent as `p_period` to admin_canteen_sales. */
export const SALES_PERIODS = ['7d', '30d', 'all'] as const;
export type SalesPeriod = (typeof SALES_PERIODS)[number];

const salesCanteen = z.object({
  canteen_id: z.string(),
  name: z.string(),
  is_active: z.boolean(),
  /** Rescue sales: picked-up orders at their price snapshot. */
  revenue: z.number(),
  portions: z.number(),
  orders: z.number(),
  /** Regular sales from the daily logs (sold x normal price); meaningless when has_logs is false. */
  has_logs: z.boolean().default(false),
  logged_revenue: z.number().default(0),
  logged_portions: z.number().default(0),
});
const topMenu = z.object({
  menu_item_id: z.string(),
  name: z.string(),
  canteen: z.string(),
  portions: z.number(),
  revenue: z.number(),
  share: z.number(),
  /** Only in top_menus_all: the split between logged and rescued portions. */
  logged_portions: z.number().optional(),
  rescued_portions: z.number().optional(),
});
const salesReport = z.object({
  canteens: z.array(salesCanteen),
  top_menus: z.array(topMenu),
  top_menus_all: z.array(topMenu).default([]),
});
export type SalesCanteen = z.infer<typeof salesCanteen>;
export type TopMenu = z.infer<typeof topMenu>;
export type SalesReport = z.infer<typeof salesReport>;

const isoOrNull = z.string().nullable();

const campusRow = z.object({
  canteen_id: z.string(),
  canteen_name: z.string(),
  portions_saved: z.number(),
  rupiah_saved: z.number(),
  picked_up_orders: z.number(),
  is_active: z.boolean(),
  has_account: z.boolean(),
  last_sign_in_at: isoOrNull,
  last_activity_at: isoOrNull,
});
export type CampusRow = z.infer<typeof campusRow>;

const canteenRow = z.object({
  id: z.string(),
  name: z.string(),
  location: z.string(),
  is_active: z.boolean(),
  login_id: z.string(),
  active_listings: z.number(),
  active_portions: z.number(),
  last_sign_in_at: isoOrNull,
  created_at: z.string(),
});
export type CanteenRow = z.infer<typeof canteenRow>;

const canteenDetail = z.object({
  id: z.string(),
  name: z.string(),
  location: z.string(),
  is_active: z.boolean(),
  login_id: z.string(),
  has_account: z.boolean(),
  last_sign_in_at: isoOrNull,
  created_at: z.string(),
  active_menu_items: z.number(),
  active_listings: z.number(),
  active_portions: z.number(),
  /** Reserved portions waiting for pickup (a portions count, not an order count). */
  pending_orders: z.number(),
  portions_saved: z.number(),
  rupiah_saved: z.number(),
  weekly_portions: z.array(z.object({ day: z.string(), portions: z.number() })),
  top_items: z.array(z.object({ name: z.string(), portions: z.number() })),
});
export type CanteenDetail = z.infer<typeof canteenDetail>;

export const HISTORY_ACTIONS = [
  'canteen_created',
  'canteen_updated',
  'canteen_deactivated',
  'canteen_reactivated',
  'password_reset',
] as const;
export type HistoryAction = (typeof HISTORY_ACTIONS)[number];

const historyRow = z.object({
  id: z.number(),
  action: z.enum(HISTORY_ACTIONS),
  details: z.record(z.string(), z.unknown()),
  actor_name: z.string().nullable(),
  created_at: z.string(),
});
export type HistoryRow = z.infer<typeof historyRow>;

/** Parses an RPC result; an unexpected shape is an UNKNOWN error, never rendered. */
function parseRows<S extends z.ZodType>(schema: S, data: unknown): z.infer<S>[] {
  const parsed = z.array(schema).safeParse(data);
  if (!parsed.success) throw new Error('UNKNOWN');
  return parsed.data;
}

export async function fetchCampusImpact(period: Period): Promise<CampusRow[]> {
  const { data, error } = await supabase.rpc('get_campus_impact', { p_period: period });
  if (error) throw error;
  return parseRows(campusRow, data);
}

/** Picked-up orders only, valued at each order's price snapshot. */
export async function fetchSales(
  canteenId: string | null,
  period: SalesPeriod,
): Promise<SalesReport> {
  const { data, error } = await supabase.rpc('admin_canteen_sales', {
    p_canteen_id: canteenId ?? undefined,
    p_period: period,
  });
  if (error) throw error;
  const parsed = salesReport.safeParse(data);
  if (!parsed.success) throw new Error('UNKNOWN');
  return parsed.data;
}

export async function fetchCanteens(): Promise<CanteenRow[]> {
  const { data, error } = await supabase.rpc('admin_list_canteens');
  if (error) throw error;
  return parseRows(canteenRow, data);
}

export async function fetchCanteen(id: string): Promise<CanteenDetail> {
  const { data, error } = await supabase.rpc('admin_get_canteen', { p_canteen_id: id });
  if (error) throw error;
  const row = parseRows(canteenDetail, data)[0];
  if (!row) throw new Error('CANTEEN_NOT_FOUND');
  return row;
}

export async function fetchHistory(id: string): Promise<HistoryRow[]> {
  const { data, error } = await supabase.rpc('admin_canteen_history', {
    p_canteen_id: id,
    p_limit: 50,
  });
  if (error) throw error;
  return parseRows(historyRow, data);
}

export async function updateCanteen(input: {
  id: string;
  name: string;
  location: string;
}): Promise<void> {
  const { error } = await supabase.rpc('admin_update_canteen', {
    p_canteen_id: input.id,
    p_name: input.name,
    p_location: input.location,
  });
  if (error) throw error;
}

/**
 * Calls an admin Edge Function. A non-2xx answer carries `{ error: CODE }`; it is rethrown as
 * `new Error(CODE)` so rpcErrorKey maps it like an RPC error. Passwords are only in the request
 * and (when generated by the server) the response; nothing is logged.
 */
async function invokeAdmin<S extends z.ZodType>(
  name: string,
  body: Record<string, unknown>,
  schema: S,
): Promise<z.infer<S>> {
  const { data, error } = await supabase.functions.invoke(name, { body });
  if (error) {
    let code = 'UNKNOWN';
    const context: unknown =
      typeof error === 'object' && error !== null && 'context' in error ? error.context : null;
    if (context instanceof Response) {
      const payload: unknown = await context.json().catch(() => null);
      const parsed = z.object({ error: z.string() }).safeParse(payload);
      if (parsed.success) code = parsed.data.error;
    } else if (error instanceof Error && /fetch|network/i.test(error.message)) {
      code = 'NETWORK';
    }
    throw new Error(code);
  }
  const parsed = schema.safeParse(data);
  if (!parsed.success) throw new Error('UNKNOWN');
  return parsed.data;
}

export type CreateCanteenInput = {
  name: string;
  location: string;
  loginId: string;
  password?: string;
  isActive: boolean;
};

const createdSchema = z.object({
  canteen: z.object({ id: z.string() }),
  loginId: z.string(),
  password: z.string().optional(),
});
export type CreatedCanteen = z.infer<typeof createdSchema>;

export function createCanteen(input: CreateCanteenInput): Promise<CreatedCanteen> {
  return invokeAdmin('admin-create-canteen', input, createdSchema);
}

const resetSchema = z.object({ password: z.string().optional() });

export async function resetCanteenPassword(input: {
  canteenId: string;
  password?: string;
}): Promise<{ password?: string }> {
  return invokeAdmin('admin-reset-canteen-password', input, resetSchema);
}

const activeSchema = z.object({
  active: z.boolean(),
  closedListings: z.number(),
  cancelledOrders: z.number(),
});

export function setCanteenActive(input: { canteenId: string; active: boolean }) {
  return invokeAdmin('admin-set-canteen-active', input, activeSchema);
}
