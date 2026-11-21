/**
 * Request handling for the predict-surplus Edge Function. Dependencies are
 * injected so the logic runs unchanged in Deno (index.ts) and in Jest.
 * The only bare import is "zod", mapped in the function's deno.json.
 */
import { z } from 'zod';

import { BAD_JSON, hasBearer, isJsonRequest, json, readJsonBody, TOO_LARGE } from '../http.ts';

import type { LogSample } from './baseline.ts';
import { discountForRatio, SAME_WEEKDAY_WINDOW, weekdayOf } from './baseline.ts';
import { predictStatistical, STAT_MODEL_VERSION } from './statistical.ts';
import { buildFeatures } from '../ml-features.ts';
import { loadModel, predictLgbm, predictLgbmRange } from '../lgbm.ts';
import { MODEL } from '../ml-v1.model.ts';

const mlModel = loadModel(MODEL);
export const ML_MODEL_VERSION = 'ml-v1';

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
  method: string;
  backtest_mae: number | null;
  predicted_low: number | null;
  predicted_high: number | null;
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

function fail(status: number, error: ErrorCode, cors: Record<string, string>): Response {
  return json(status, { error }, cors);
}

export async function handlePredictRequest(req: Request, deps: PredictDeps): Promise<Response> {
  const cors = deps.corsHeaders;
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return fail(405, 'INVALID_INPUT', cors);

  if (!hasBearer(req)) return fail(401, 'UNAUTHENTICATED', cors);

  if (!isJsonRequest(req)) {
    return fail(415, 'INVALID_INPUT', cors);
  }
  const raw = await readJsonBody(req, MAX_BODY_BYTES);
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

    const results = items.map((item) => {
      const itemLogs = byItem.get(item.id) ?? [];
      let pred: ReturnType<typeof predictStatistical> = null;

      try {
        const rawLogs = itemLogs.map((l) => ({
          log_date: l.logDate,
          produced: l.produced,
          sold: l.sold,
        }));
        const features = buildFeatures(rawLogs, targetDate);

        if (features !== null) {
          const rawPred = predictLgbm(mlModel, features);
          const predictedLeftover = Math.round(rawPred * 100) / 100;

          // Suggested production & discount follow the baseline rules
          const targetWeekday = weekdayOf(targetDate);
          const prior = itemLogs.filter((l) => l.logDate < targetDate);
          const same = prior.filter((l) => weekdayOf(l.logDate) === targetWeekday);
          const basis = same.slice(-SAME_WEEKDAY_WINDOW);
          const producedMean =
            basis.length > 0 ? basis.reduce((sum, s) => sum + s.produced, 0) / basis.length : 0;
          const soldSum = basis.reduce((sum, s) => sum + s.sold, 0);
          const suggestedProduction =
            basis.length > 0 ? Math.floor((soldSum + basis.length - 1) / basis.length) : 0;
          const ratio = producedMean === 0 ? 0 : predictedLeftover / producedMean;

          // Quantile range. Any failure here must not fail the request: the
          // item keeps its point forecast with a null range.
          let predictedLow: number | null = null;
          let predictedHigh: number | null = null;
          try {
            const range = predictLgbmRange(mlModel, features);
            predictedLow = Math.round(range.low * 100) / 100;
            predictedHigh = Math.round(range.high * 100) / 100;
          } catch {
            predictedLow = null;
            predictedHigh = null;
          }

          pred = {
            predictedLeftover,
            suggestedProduction,
            suggestedDiscountPercent: discountForRatio(ratio),
            sampleCount: prior.length,
            usedFallback: false,
            inputsSimulated: prior.some((l) => l.isSimulated),
            method: 'lightgbm' as const,
            backtestMae: mlModel.meta.validationMae,
            predictedLow,
            predictedHigh,
            modelVersion: ML_MODEL_VERSION,
          };
        }
      } catch {
        // Fall back to stat-v2 on any exception in the ML path
        pred = null;
      }

      if (!pred) {
        pred = predictStatistical(itemLogs, targetDate);
      }

      return {
        menuItemId: item.id,
        name: item.name,
        normalPrice: item.normal_price,
        prediction: pred,
      };
    });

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
              method: r.prediction.method,
              backtest_mae: r.prediction.backtestMae,
              predicted_low: r.prediction.predictedLow,
              predicted_high: r.prediction.predictedHigh,
            },
          ]
        : [],
    );
    if (rows.length > 0) await deps.savePredictions(rows);

    return json(200, { targetDate, modelVersion: STAT_MODEL_VERSION, items: results }, cors);
  } catch {
    // Never echo internal errors (they may contain SQL or tokens).
    return fail(500, 'UNKNOWN', cors);
  }
}
