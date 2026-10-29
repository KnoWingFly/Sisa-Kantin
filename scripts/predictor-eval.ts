/**
 * Walk-forward evaluation of leftover predictors (SPEC 7A, optional stage 2).
 * Pure TypeScript: used by scripts/evaluate-predictor.ts and by Jest.
 *
 * For every menu item and every held-out date, each method predicts the
 * leftover from logs strictly BEFORE that date (no peeking), and the absolute
 * error against the real leftover is recorded. Methods are compared only on
 * the (item, date) pairs where all of them produced a prediction.
 */
import {
  predictBaseline,
  weekdayOf,
  type LogSample,
} from '../supabase/functions/_shared/prediction/baseline.ts';

export type Predictor = (logs: readonly LogSample[], targetDate: string) => number | null;

export const baseline: Predictor = (logs, date) =>
  predictBaseline(logs, date)?.predictedLeftover ?? null;

/** Recency weights for the last 4 same-weekday samples (newest first). */
const WEIGHTS = [4, 3, 2, 1] as const;

/**
 * Candidate: weighted moving average of the same weekday (newest counts most),
 * with at least 2 same-weekday samples; otherwise the mean of all earlier logs.
 */
export const weightedWeekday: Predictor = (logs, date) => {
  const history = logs
    .filter((l) => l.logDate < date)
    .slice()
    .sort((a, b) => (a.logDate < b.logDate ? 1 : -1));
  if (history.length === 0) return null;
  const same = history.filter((l) => weekdayOf(l.logDate) === weekdayOf(date)).slice(0, 4);
  if (same.length >= 2) {
    let sum = 0;
    let weights = 0;
    same.forEach((l, i) => {
      const w = WEIGHTS[i] ?? 1;
      sum += w * (l.produced - l.sold);
      weights += w;
    });
    return sum / weights;
  }
  return history.reduce((s, l) => s + (l.produced - l.sold), 0) / history.length;
};

export type ItemLogs = { itemId: string; logs: LogSample[] };

export type EvalResult = {
  methods: Record<string, { mae: number; n: number }>;
  /** Items where each method had the lower MAE (ties count for neither). */
  itemWins: Record<string, number>;
  heldOutDates: string[];
};

/** Evaluates on the last `heldOutDays` distinct log dates. */
export function walkForward(
  items: readonly ItemLogs[],
  methods: Record<string, Predictor>,
  heldOutDays: number,
): EvalResult {
  const allDates = [...new Set(items.flatMap((i) => i.logs.map((l) => l.logDate)))].sort();
  const heldOutDates = allDates.slice(-heldOutDays);
  const names = Object.keys(methods);
  const totals = Object.fromEntries(names.map((n) => [n, { err: 0, n: 0 }]));
  const itemWins = Object.fromEntries(names.map((n) => [n, 0]));

  for (const item of items) {
    const itemErr = Object.fromEntries(names.map((n) => [n, 0]));
    let itemN = 0;
    for (const date of heldOutDates) {
      const actual = item.logs.find((l) => l.logDate === date);
      if (!actual) continue;
      const preds = names.map((n) => methods[n]?.(item.logs, date) ?? null);
      if (preds.some((p) => p === null)) continue;
      itemN += 1;
      names.forEach((n, i) => {
        const e = Math.abs((preds[i] as number) - (actual.produced - actual.sold));
        itemErr[n] = (itemErr[n] ?? 0) + e;
        const t = totals[n];
        if (t) {
          t.err += e;
          t.n += 1;
        }
      });
    }
    if (itemN === 0) continue;
    const best = Math.min(...names.map((n) => itemErr[n] ?? Infinity));
    const winners = names.filter((n) => itemErr[n] === best);
    if (winners.length === 1 && winners[0]) itemWins[winners[0]] = (itemWins[winners[0]] ?? 0) + 1;
  }

  const methodsOut = Object.fromEntries(
    names.map((n) => {
      const t = totals[n] ?? { err: 0, n: 0 };
      return [n, { mae: t.n ? Math.round((t.err / t.n) * 1000) / 1000 : NaN, n: t.n }];
    }),
  );
  return { methods: methodsOut, itemWins, heldOutDates };
}

/**
 * "Clearly better": at least 10% lower MAE than the baseline AND the lower MAE on
 * a majority of items. Anything less keeps the simpler baseline.
 */
export function clearlyBetter(result: EvalResult, candidate: string): boolean {
  const base = result.methods.baseline;
  const cand = result.methods[candidate];
  if (!base || !cand || !base.n || base.n !== cand.n) return false;
  const items = Object.values(result.itemWins).reduce((a, b) => a + b, 0);
  const wins = result.itemWins[candidate] ?? 0;
  return cand.mae <= base.mae * 0.9 && wins * 2 > items;
}
