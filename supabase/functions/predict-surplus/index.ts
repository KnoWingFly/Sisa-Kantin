// predict-surplus: computes tomorrow's (or a given day's) baseline predictions for
// the caller's canteen and stores them.
// - JWT verified by the platform (verify_jwt) and again here; canteen role checked.
// - Everything is READ with a client carrying the caller's JWT, so RLS applies.
// - Predictions are WRITTEN with the service role, because API users have no write
//   access to `predictions` (so values can't be forged). Only rows computed here,
//   for menu items just read through the caller's RLS scope, are written.
// - No tokens, keys or bodies are logged.
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import {
  handlePredictRequest,
  type Caller,
  type LogRow,
  type PredictDeps,
} from '../_shared/prediction/handler.ts';

/** Whole-request budget for all outbound calls together. */
const REQUEST_DEADLINE_MS = 20_000;
const PAGE_SIZE = 1000; // PostgREST max_rows
const MAX_LOG_ROWS = 20_000;

/**
 * CORS: ALLOWED_ORIGINS (comma-separated, set as a function secret in production)
 * limits which sites may call this function; when unset (local dev) any origin may.
 * It is a bearer-token API without cookies, so CORS is not what protects it.
 */
function corsFor(req: Request): Record<string, string> {
  const allowed = (Deno.env.get('ALLOWED_ORIGINS') ?? '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  const origin = req.headers.get('origin') ?? '';
  const allowOrigin = allowed.length === 0 ? '*' : allowed.includes(origin) ? origin : allowed[0];
  return {
    'Access-Control-Allow-Origin': allowOrigin ?? '*',
    'Access-Control-Allow-Headers':
      'authorization, x-client-info, apikey, content-type, x-retry-count',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  };
}

function todayJakarta(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function depsFor(req: Request): PredictDeps {
  const deadline = AbortSignal.timeout(REQUEST_DEADLINE_MS);
  const fetchWithDeadline: typeof fetch = (input, init) =>
    fetch(input, { ...init, signal: deadline });

  const authorization = req.headers.get('authorization') ?? '';
  const token = authorization.replace(/^Bearer\s+/i, '');
  const url = Deno.env.get('SUPABASE_URL') ?? '';
  const userClient: SupabaseClient = createClient(url, Deno.env.get('SUPABASE_ANON_KEY') ?? '', {
    global: { headers: { Authorization: authorization }, fetch: fetchWithDeadline },
    auth: { persistSession: false, autoRefreshToken: false },
  });

  return {
    corsHeaders: corsFor(req),
    todayJakarta,
    async getCaller(): Promise<Caller | null> {
      const { data, error } = await userClient.auth.getUser(token);
      if (error || !data.user) return null;
      const { data: profile, error: profileError } = await userClient
        .from('profiles')
        .select('role, canteen_id')
        .eq('id', data.user.id)
        .single();
      if (profileError || !profile) return null;
      return { userId: data.user.id, role: profile.role, canteenId: profile.canteen_id };
    },
    async loadMenuItems(canteenId) {
      const { data, error } = await userClient
        .from('menu_items')
        .select('id, name, normal_price')
        .eq('canteen_id', canteenId)
        .eq('is_active', true)
        .order('id')
        .limit(200);
      if (error) throw new Error('menu');
      return data;
    },
    async loadLogs(itemIds, fromDate, beforeDate) {
      // Page through in a fixed order: never rely on .limit() above PostgREST's max_rows.
      const rows: LogRow[] = [];
      for (let offset = 0; ; offset += PAGE_SIZE) {
        const { data, error } = await userClient
          .from('daily_logs')
          .select('menu_item_id, log_date, produced, sold, is_simulated')
          .in('menu_item_id', itemIds)
          .gte('log_date', fromDate)
          .lt('log_date', beforeDate)
          .order('menu_item_id')
          .order('log_date')
          .range(offset, offset + PAGE_SIZE - 1);
        if (error) throw new Error('logs');
        rows.push(...data);
        if (data.length < PAGE_SIZE) return rows;
        if (rows.length >= MAX_LOG_ROWS) throw new Error('too many logs'); // fail closed
      }
    },
    async savePredictions(rows) {
      // Server-side write of values computed above (see header comment).
      const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '', {
        global: { fetch: fetchWithDeadline },
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const { error } = await admin
        .from('predictions')
        .upsert(rows, { onConflict: 'menu_item_id,target_date,model_version' });
      if (error) throw new Error('save');
    },
  };
}

Deno.serve((req) => handlePredictRequest(req, depsFor(req)));
