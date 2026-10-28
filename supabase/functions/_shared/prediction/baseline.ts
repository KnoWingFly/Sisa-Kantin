/**
 * Baseline surplus predictor (SPEC section 7A). Pure TypeScript: no Deno or
 * Node APIs and no imports, so Jest and the Edge Function bundle share it.
 *
 * Rules, per menu item and target date:
 * - Samples are logs strictly before the target date.
 * - Predicted leftover = mean leftover of the same weekday over the last 4
 *   occurrences. With fewer than 3 same-weekday samples, the mean of all logs.
 *   With no logs at all: null ("insufficient data"); numbers are never invented.
 * - Suggested production = ceil(mean sold) over the same sample set.
 * - Discount tier by r = predicted leftover / mean produced:
 *   r < 10% -> 20%; 10% <= r < 25% -> 30%; 25% <= r <= 40% -> 40%; r > 40% -> 50%.
 *   With zero mean production there is no surplus: r = 0 -> 20%.
 * - No outlier trimming (the spec does not ask for it).
 */

export const BASELINE_MODEL_VERSION = 'baseline-v1';
export const SAME_WEEKDAY_WINDOW = 4;
export const MIN_SAME_WEEKDAY_SAMPLES = 3;

export type LogSample = {
  /** Calendar date "YYYY-MM-DD" (Asia/Jakarta). */
  logDate: string;
  produced: number;
  sold: number;
  isSimulated: boolean;
};

export type BaselinePrediction = {
  /** Mean leftover, rounded to 2 decimals. */
  predictedLeftover: number;
  suggestedProduction: number;
  suggestedDiscountPercent: 20 | 30 | 40 | 50;
  sampleCount: number;
  /** True when fewer than 3 same-weekday samples forced the all-logs mean. */
  usedFallback: boolean;
  /** True when any sample used was simulated (demo data). */
  inputsSimulated: boolean;
  modelVersion: string;
};

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Day of week (0 = Sunday) for a calendar date, independent of any time zone. */
export function weekdayOf(date: string): number {
  const match = DATE_PATTERN.exec(date);
  if (!match) throw new Error(`invalid date: ${date}`);
  return new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]))).getUTCDay();
}

/** Discount tier for a leftover ratio (see the boundary rules above). */
export function discountForRatio(ratio: number): 20 | 30 | 40 | 50 {
  if (!(ratio >= 0.1)) return 20; // also covers NaN from zero production
  if (ratio < 0.25) return 30;
  if (ratio <= 0.4) return 40;
  return 50;
}

/** Rounds to 2 decimals, half away from zero, from an exact integer sum and count. */
function meanRounded2(sum: number, count: number): number {
  return Math.round((sum * 100) / count) / 100;
}

/** ceil(sum / count) using integer arithmetic only (no floating-point surprises). */
function ceilDiv(sum: number, count: number): number {
  return Math.floor((sum + count - 1) / count);
}

export function predictBaseline(
  logs: readonly LogSample[],
  targetDate: string,
): BaselinePrediction | null {
  const targetWeekday = weekdayOf(targetDate);
  const history = logs
    .filter((log) => log.logDate < targetDate)
    .slice()
    .sort((a, b) => (a.logDate < b.logDate ? 1 : a.logDate > b.logDate ? -1 : 0));

  if (history.length === 0) return null;

  const sameWeekday = history
    .filter((log) => weekdayOf(log.logDate) === targetWeekday)
    .slice(0, SAME_WEEKDAY_WINDOW);
  const usedFallback = sameWeekday.length < MIN_SAME_WEEKDAY_SAMPLES;
  const samples = usedFallback ? history : sameWeekday;

  let leftoverSum = 0;
  let producedSum = 0;
  let soldSum = 0;
  for (const s of samples) {
    leftoverSum += s.produced - s.sold;
    producedSum += s.produced;
    soldSum += s.sold;
  }
  const n = samples.length;
  const ratio = producedSum === 0 ? 0 : leftoverSum / producedSum;

  return {
    predictedLeftover: meanRounded2(leftoverSum, n),
    suggestedProduction: ceilDiv(soldSum, n),
    suggestedDiscountPercent: discountForRatio(ratio),
    sampleCount: n,
    usedFallback,
    inputsSimulated: samples.some((s) => s.isSimulated),
    modelVersion: BASELINE_MODEL_VERSION,
  };
}
