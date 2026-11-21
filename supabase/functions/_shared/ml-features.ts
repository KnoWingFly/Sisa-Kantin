/**
 * ml-features.ts — Feature engineering for the ml-v1 pooled LightGBM predictor.
 *
 * Pure TypeScript: no Deno globals, no URL imports, no network — importable by Jest.
 * Mirrors ml/features.py exactly (same feature names, same window, same validity check).
 *
 * Features (8), fixed order:
 *   0  dow                    day-of-week of target_date (Monday=0 ... Sunday=6)
 *   1  same_dow_last1         leftover of the most recent same-weekday record
 *   2  same_dow_last2         leftover of the second-most-recent same-weekday record
 *   3  same_dow_mean4         mean leftover of the last 4 same-weekday records
 *   4  same_dow_mean_produced4 mean produced of the last 4 same-weekday records
 *   5  same_dow_mean_sold4    mean sold of the last 4 same-weekday records
 *   6  recent7_mean_leftover  mean leftover of the most recent 7 log days
 *   7  window_mean_leftover   mean leftover over the entire 84-day window
 *
 * Validity: returns null when fewer than 4 same-weekday records OR fewer than
 * 7 total records exist in the 84-day window strictly before target_date.
 */

export const WINDOW_DAYS = 84;
export const MIN_SAME_DOW = 4;
export const MIN_TOTAL = 7;

/** Log entry as provided by the Edge Function (from daily_logs). */
export type LogEntry = {
  log_date: string; // "YYYY-MM-DD"
  produced: number;
  sold: number;
};

/**
 * Day-of-week for a "YYYY-MM-DD" calendar date.
 * Returns 0 (Monday) through 6 (Sunday) — Python weekday() convention.
 * Note: JavaScript Date.getUTCDay() returns 0=Sunday; we convert.
 */
function dowOf(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  const jsDay = new Date(Date.UTC(y ?? 0, (m ?? 1) - 1, d ?? 1)).getUTCDay(); // 0=Sun
  return (jsDay + 6) % 7; // convert to Monday=0
}

/** Add days to a "YYYY-MM-DD" string without time-zone issues. */
function addDaysToDate(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const t = new Date(Date.UTC(y ?? 0, (m ?? 1) - 1, d ?? 1) + days * 86_400_000);
  return t.toISOString().slice(0, 10);
}

function mean(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

/**
 * Build 8 features for one (item, target_date) pair from the item's raw logs.
 *
 * Returns null if the row is invalid (not enough same-weekday or total records).
 * Caller must pass only logs that belong to this item.
 */
export function buildFeatures(logs: readonly LogEntry[], targetDate: string): number[] | null {
  const windowStart = addDaysToDate(targetDate, -WINDOW_DAYS);

  // Filter: strictly before target_date AND within the 84-day window
  const window = logs
    .filter((l) => l.log_date >= windowStart && l.log_date < targetDate)
    .slice()
    .sort((a, b) => (a.log_date < b.log_date ? -1 : a.log_date > b.log_date ? 1 : 0));

  if (window.length < MIN_TOTAL) return null;

  const targetDow = dowOf(targetDate);
  const sameDow = window.filter((l) => dowOf(l.log_date) === targetDow);

  if (sameDow.length < MIN_SAME_DOW) return null;

  // Last 4 same-weekday records (window is sorted asc → tail = most recent)
  const last4 = sameDow.slice(-4);
  const last4Leftovers = last4.map((l) => l.produced - l.sold);
  const last4Produced = last4.map((l) => l.produced);
  const last4Sold = last4.map((l) => l.sold);

  const sameDowLast1 = last4Leftovers[last4Leftovers.length - 1] ?? 0;
  const sameDowLast2 = last4Leftovers[last4Leftovers.length - 2] ?? 0;
  const sameDowMean4 = mean(last4Leftovers);
  const sameDowMeanProduced4 = mean(last4Produced);
  const sameDowMeanSold4 = mean(last4Sold);

  // Last 7 log days (chronological tail of the full window)
  const last7 = window.slice(-7);
  const recent7MeanLeftover = mean(last7.map((l) => l.produced - l.sold));

  // Whole window mean
  const windowMeanLeftover = mean(window.map((l) => l.produced - l.sold));

  return [
    targetDow,
    sameDowLast1,
    sameDowLast2,
    sameDowMean4,
    sameDowMeanProduced4,
    sameDowMeanSold4,
    recent7MeanLeftover,
    windowMeanLeftover,
  ];
}
