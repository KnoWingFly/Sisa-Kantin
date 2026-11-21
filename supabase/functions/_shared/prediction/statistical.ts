/**
 * Statistical surplus predictor "stat-v2". Pure TypeScript: no Deno or Node APIs, no network and
 * no model API, so Jest and the Edge Function bundle share it. No LLM anywhere.
 *
 * Per menu item and target date (only logs strictly before the target date are used):
 * - The series is that item's leftover on the target's weekday, oldest first.
 * - Candidates, each a forecast of the next value from earlier values only:
 *   1. mean_last4: mean of the last 4 same-weekday values;
 *   2. weighted:   recency-weighted mean, weight 0.6^age (newest = 1), last 8 values;
 *   3. ses:        simple exponential smoothing, alpha 0.5.
 * - Choice by walk-forward MAE: every point from the 2nd on is predicted from the points before
 *   it. That needs at least 4 points; with fewer, candidate 1 is used and there is no backtest.
 *   Ties keep the simpler candidate (1, then 2, then 3).
 * - Fewer than 3 same-weekday samples: the mean leftover of all logs ("mean_all").
 * - No logs: null ("belum cukup data"); numbers are never invented.
 * Production and discount suggestions keep the baseline-v1 rules (see baseline.ts).
 */
import {
  discountForRatio,
  MIN_SAME_WEEKDAY_SAMPLES,
  SAME_WEEKDAY_WINDOW,
  weekdayOf,
  type LogSample,
} from './baseline.ts';

export const STAT_MODEL_VERSION = 'stat-v2';
export const MIN_BACKTEST_POINTS = 4;
export const WEIGHT_DECAY = 0.6;
export const WEIGHTED_WINDOW = 8;
export const SES_ALPHA = 0.5;

export type StatMethod = 'mean_last4' | 'weighted' | 'ses' | 'mean_all';
export type PredictMethod = StatMethod | 'lightgbm';

export type StatPrediction = {
  /** Rounded to 2 decimals, never negative. */
  predictedLeftover: number;
  suggestedProduction: number;
  suggestedDiscountPercent: 20 | 30 | 40 | 50;
  /** Logs behind the forecast (same-weekday series, or all logs for mean_all). */
  sampleCount: number;
  usedFallback: boolean;
  inputsSimulated: boolean;
  method: PredictMethod;
  /** Walk-forward mean absolute error of the chosen method, in portions; null when not evaluated. */
  backtestMae: number | null;
  /** ml-v1 quantile range (10th to 90th percentile); null for stat-v2 or a failed range. */
  predictedLow: number | null;
  predictedHigh: number | null;
  modelVersion: string;
};

type Forecaster = (history: readonly number[]) => number;

const mean = (values: readonly number[]) =>
  values.length === 0 ? 0 : values.reduce((a, b) => a + b, 0) / values.length;

export const forecasters: Record<Exclude<StatMethod, 'mean_all'>, Forecaster> = {
  mean_last4: (h) => mean(h.slice(-SAME_WEEKDAY_WINDOW)),
  weighted: (h) => {
    const recent = h.slice(-WEIGHTED_WINDOW);
    let sum = 0;
    let weights = 0;
    recent.forEach((value, index) => {
      const w = WEIGHT_DECAY ** (recent.length - 1 - index);
      sum += w * value;
      weights += w;
    });
    return weights === 0 ? 0 : sum / weights;
  },
  ses: (h) => {
    if (h.length === 0) return 0;
    let level = h[0] ?? 0;
    for (const value of h.slice(1)) level = SES_ALPHA * value + (1 - SES_ALPHA) * level;
    return level;
  },
};

const ORDER: Exclude<StatMethod, 'mean_all'>[] = ['mean_last4', 'weighted', 'ses'];

/** Walk-forward MAE: each point from index 1 on is forecast from the points before it. */
export function walkForwardMae(series: readonly number[], forecast: Forecaster): number {
  let error = 0;
  let count = 0;
  for (let i = 1; i < series.length; i += 1) {
    error += Math.abs(forecast(series.slice(0, i)) - (series[i] ?? 0));
    count += 1;
  }
  return count === 0 ? 0 : error / count;
}

const round2 = (value: number) => Math.round(value * 100) / 100;

export function predictStatistical(
  logs: readonly LogSample[],
  targetDate: string,
): StatPrediction | null {
  const history = logs
    .filter((log) => log.logDate < targetDate)
    .slice()
    .sort((a, b) => (a.logDate < b.logDate ? -1 : a.logDate > b.logDate ? 1 : 0));
  if (history.length === 0) return null;

  const weekday = weekdayOf(targetDate);
  const same = history.filter((log) => weekdayOf(log.logDate) === weekday);
  const usedFallback = same.length < MIN_SAME_WEEKDAY_SAMPLES;
  const leftover = (s: LogSample) => s.produced - s.sold;

  let method: StatMethod;
  let predicted: number;
  let backtestMae: number | null = null;
  let used: LogSample[];
  if (usedFallback) {
    method = 'mean_all';
    used = history;
    predicted = mean(history.map(leftover));
  } else {
    used = same;
    const series = same.map(leftover);
    let chosen: Exclude<StatMethod, 'mean_all'> = 'mean_last4';
    if (series.length >= MIN_BACKTEST_POINTS) {
      let best = Number.POSITIVE_INFINITY;
      for (const name of ORDER) {
        const mae = walkForwardMae(series, forecasters[name]);
        if (mae < best - 1e-9) {
          best = mae;
          chosen = name;
        }
      }
      backtestMae = round2(best);
    }
    method = chosen;
    predicted = forecasters[chosen](series);
  }

  // Production and discount: the baseline's sample set (last 4 same-weekday days, or all logs).
  const basis = usedFallback ? history : same.slice(-SAME_WEEKDAY_WINDOW);
  const producedMean = mean(basis.map((s) => s.produced));
  const soldSum = basis.reduce((a, s) => a + s.sold, 0);
  const predictedLeftover = Math.max(0, round2(predicted));
  const ratio = producedMean === 0 ? 0 : predictedLeftover / producedMean;

  return {
    predictedLeftover,
    suggestedProduction: Math.floor((soldSum + basis.length - 1) / basis.length),
    suggestedDiscountPercent: discountForRatio(ratio),
    sampleCount: used.length,
    usedFallback,
    inputsSimulated: used.some((s) => s.isSimulated),
    method,
    backtestMae,
    predictedLow: null,
    predictedHigh: null,
    modelVersion: STAT_MODEL_VERSION,
  };
}
