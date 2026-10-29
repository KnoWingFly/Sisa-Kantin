/**
 * Compares the baseline predictor with one candidate on the LOCAL database's
 * daily logs (walk-forward, held-out last 14 days). Prints MAE per method.
 *
 *   npm run eval:predictor                # local stack (npx supabase start)
 *
 * Read-only. Uses the local stack's service key only to read every canteen's
 * logs; it refuses to run against anything but localhost.
 */
import { execFileSync } from 'node:child_process';

import { createClient } from '@supabase/supabase-js';

import type { LogSample } from '../supabase/functions/_shared/prediction/baseline.ts';
import {
  baseline,
  clearlyBetter,
  walkForward,
  weightedWeekday,
  type ItemLogs,
} from './predictor-eval.ts';

const HELD_OUT_DAYS = 14;

const status = JSON.parse(
  execFileSync('npx', ['supabase', 'status', '-o', 'json'], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  }),
) as Record<string, string | undefined>;
const url = status.API_URL ?? '';
if (!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(url)) {
  throw new Error('Run against the local stack only (npx supabase start).');
}
const db = createClient(url, status.SERVICE_ROLE_KEY ?? '', {
  auth: { persistSession: false, autoRefreshToken: false },
});

// PostgREST returns at most 1000 rows per request, so read in pages.
const PAGE = 1000;
const data: {
  menu_item_id: string;
  log_date: string;
  produced: number;
  sold: number;
  is_simulated: boolean;
}[] = [];
for (let from = 0; ; from += PAGE) {
  const { data: page, error } = await db
    .from('daily_logs')
    .select('menu_item_id, log_date, produced, sold, is_simulated')
    .order('log_date')
    .order('id')
    .range(from, from + PAGE - 1);
  if (error) throw new Error(`Could not read logs: ${error.code}`);
  data.push(...page);
  if (page.length < PAGE) break;
}

const byItem = new Map<string, LogSample[]>();
for (const row of data) {
  const list = byItem.get(row.menu_item_id) ?? [];
  list.push({
    logDate: row.log_date,
    produced: row.produced,
    sold: row.sold,
    isSimulated: row.is_simulated,
  });
  byItem.set(row.menu_item_id, list);
}
const items: ItemLogs[] = [...byItem].map(([itemId, logs]) => ({ itemId, logs }));
const simulated = data.filter((r) => r.is_simulated).length;

const result = walkForward(items, { baseline, weightedWeekday }, HELD_OUT_DAYS);
console.log(
  JSON.stringify(
    {
      logs: data.length,
      simulatedLogs: simulated,
      items: items.length,
      heldOut: `${result.heldOutDates[0]} .. ${result.heldOutDates.at(-1)}`,
      methods: result.methods,
      itemWins: result.itemWins,
      adoptCandidate: clearlyBetter(result, 'weightedWeekday'),
    },
    null,
    2,
  ),
);
