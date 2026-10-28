/**
 * Request handling for the predict-surplus Edge Function. Dependencies are
 * injected so the logic runs unchanged in Deno (index.ts) and in Jest.
 * The only bare import is "zod", mapped in the function's deno.json.
 */
import { z } from 'zod';

import { BASELINE_MODEL_VERSION, predictBaseline, type LogSample } from './baseline.ts';

/** History read per item: 12 weeks covers the 4 same-weekday samples with room to spare. */
export const HISTORY_DAYS = 84;
export const MAX_BODY_BYTES = 4096;
/** How far ahead a canteen may ask for predictions (days from today in Jakarta). */
export const MAX_DAYS_AHEAD = 7;

export type Caller = { userId: string; role: string; canteenId: string | null };
export type MenuItemRow = { id: string; name: string; normal_price: number };
export type LogRow = {
  menu_item_id: string;
  log_date: string;
  produced: number;
  sold: number;
  is_simulated: boolean;
};
export type PredictionRow = {
  menu_item_id: string;
  target_date: string;
  predicted_leftover: number;
  suggested_production: number;
  suggested_discount_percent: number;
  sample_count: number;
  inputs_simulated: boolean;
  model_version: string;
};

export type PredictDeps = {
  /** Resolves the caller from the verified JWT; null when the token is invalid. */
  getCaller: () => Promise<Caller | null>;
  /** Active menu items of the caller's canteen (user-scoped client, RLS applies). */
  loadMenuItems: (canteenId: string) => Promise<MenuItemRow[]>;
  loadLogs: (itemIds: string[], fromDate: string, beforeDate: string) => Promise<LogRow[]>;
  /** Idempotent upsert on (menu_item_id, target_date, model_version). */
  savePredictions: (rows: PredictionRow[]) => Promise<void>;
  /** Today's calendar date in Asia/Jakarta, "YYYY-MM-DD". */
  todayJakarta: () => string;
  corsHeaders: Record<string, string>;
};

export type ErrorCode = 'NOT_ALLOWED' | 'UNAUTHENTICATED' | 'INVALID_INPUT' | 'UNKNOWN';

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Adds whole days to a calendar date without involving local time zones. */
export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number);
  const t = new Date(Date.UTC(y ?? 0, (m ?? 1) - 1, d ?? 1) + days * 86_400_000);
  return t.toISOString().slice(0, 10);
}

/** True only for an existing calendar date in "YYYY-MM-DD" form. Never throws. */
export function isRealDate(value: string): boolean {
  if (!DATE.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const t = new Date(Date.UTC(y ?? 0, (m ?? 1) - 1, d ?? 1));
  return !Number.isNaN(t.getTime()) && t.toISOString().slice(0, 10) === value;
}

export const bodySchema = z
  .object({
    // Must be a real calendar date: "2026-10-35" is rejected, not normalised.
    targetDate: z.string().regex(DATE).refine(isRealDate).optional(),
  })
  .strict();

function json(status: number, body: unknown, cors: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, 'Content-Type': 'application/json' },
  });
}

function fail(status: number, error: ErrorCode, cors: Record<string, string>): Response {
  return json(status, { error }, cors);
}

const TOO_LARGE = Symbol('too-large');
const BAD_JSON = Symbol('bad-json');

/**
 * Reads at most MAX_BODY_BYTES from the request stream and stops as soon as the
 * limit is passed, so a chunked or lying client cannot make us buffer more.
 */
async function readBody(req: Request): Promise<unknown | typeof TOO_LARGE | typeof BAD_JSON> {
  const declaredHeader = req.headers.get('content-length');
  if (declaredHeader !== null) {
    const declared = Number(declaredHeader);
    if (!Number.isInteger(declared) || declared < 0) return BAD_JSON;
    if (declared > MAX_BODY_BYTES) return TOO_LARGE;
  }
  if (!req.body) return {};
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_BODY_BYTES) {
      await reader.cancel();
      return TOO_LARGE;
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  const text = new TextDecoder().decode(bytes);
  if (text.trim() === '') return {};
  try {
    return JSON.parse(text);
  } catch {
    return BAD_JSON;
  }
}

export async function handlePredictRequest(req: Request, deps: PredictDeps): Promise<Response> {
  const cors = deps.corsHeaders;
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return fail(405, 'INVALID_INPUT', cors);

  const auth = req.headers.get('authorization') ?? '';
  if (!/^Bearer\s+\S+$/i.test(auth)) return fail(401, 'UNAUTHENTICATED', cors);

  if (!(req.headers.get('content-type') ?? '').toLowerCase().startsWith('application/json')) {
    return fail(415, 'INVALID_INPUT', cors);
  }
  const raw = await readBody(req);
  if (raw === TOO_LARGE) return fail(413, 'INVALID_INPUT', cors);
  if (raw === BAD_JSON) return fail(400, 'INVALID_INPUT', cors);
  const body = bodySchema.safeParse(raw);
  if (!body.success) return fail(400, 'INVALID_INPUT', cors);

  try {
    const caller = await deps.getCaller();
    if (!caller) return fail(401, 'UNAUTHENTICATED', cors);
    if (caller.role !== 'canteen' || !caller.canteenId) return fail(403, 'NOT_ALLOWED', cors);

    const today = deps.todayJakarta();
    const targetDate = body.data.targetDate ?? addDays(today, 1);
    if (targetDate <= today || targetDate > addDays(today, MAX_DAYS_AHEAD)) {
      return fail(400, 'INVALID_INPUT', cors);
    }

    const items = await deps.loadMenuItems(caller.canteenId);
    const logs =
      items.length === 0
        ? []
        : await deps.loadLogs(
            items.map((i) => i.id),
            addDays(targetDate, -HISTORY_DAYS),
            targetDate,
          );

    const byItem = new Map<string, LogSample[]>();
    for (const log of logs) {
      const list = byItem.get(log.menu_item_id) ?? [];
      list.push({
        logDate: log.log_date,
        produced: log.produced,
        sold: log.sold,
        isSimulated: log.is_simulated,
      });
      byItem.set(log.menu_item_id, list);
    }

    const results = items.map((item) => ({
      menuItemId: item.id,
      name: item.name,
      normalPrice: item.normal_price,
      prediction: predictBaseline(byItem.get(item.id) ?? [], targetDate),
    }));

    const rows: PredictionRow[] = results.flatMap((r) =>
      r.prediction
        ? [
            {
              menu_item_id: r.menuItemId,
              target_date: targetDate,
              predicted_leftover: r.prediction.predictedLeftover,
              suggested_production: r.prediction.suggestedProduction,
              suggested_discount_percent: r.prediction.suggestedDiscountPercent,
              sample_count: r.prediction.sampleCount,
              inputs_simulated: r.prediction.inputsSimulated,
              model_version: r.prediction.modelVersion,
            },
          ]
        : [],
    );
    if (rows.length > 0) await deps.savePredictions(rows);

    return json(200, { targetDate, modelVersion: BASELINE_MODEL_VERSION, items: results }, cors);
  } catch {
    // Never echo internal errors (they may contain SQL or tokens).
    return fail(500, 'UNKNOWN', cors);
  }
}
