import type { ItemPrediction } from '../predictions';

/** One item's forecast, once the function has produced a prediction for it. */
export type Prediction = NonNullable<ItemPrediction['prediction']>;

export type ForecastSummary = {
  /** Sum of the rounded per-item leftovers, so the numbers shown on the cards add up. */
  totalLeftover: number;
  /** Suggested production for all predicted items. */
  totalProduction: number;
  /** Sum of the rounded 10th percentile, only when every predicted item has a range. */
  totalLow: number | null;
  /** Sum of the rounded 90th percentile, only when every predicted item has a range. */
  totalHigh: number | null;
  predictedCount: number;
  insufficientCount: number;
  totalCount: number;
  /** True only when there is at least one prediction and all of them use simulated inputs. */
  allSimulated: boolean;
};

/**
 * Summarises tomorrow for the plan card. Portions are rounded per item before summing: display
 * rounding only, and it keeps the visible card numbers consistent with the visible total.
 */
export function summarizePredictions(items: ItemPrediction[]): ForecastSummary {
  let totalLeftover = 0;
  let totalProduction = 0;
  let totalLow = 0;
  let totalHigh = 0;
  let predictedCount = 0;
  let insufficientCount = 0;
  let everyRange = true;
  let allSimulated = true;

  for (const item of items) {
    const prediction = item.prediction;
    if (prediction === null) {
      insufficientCount += 1;
      continue;
    }
    predictedCount += 1;
    totalLeftover += Math.round(prediction.predictedLeftover);
    totalProduction += prediction.suggestedProduction;
    if (prediction.predictedLow === null || prediction.predictedLow === undefined) {
      everyRange = false;
    } else {
      totalLow += Math.round(prediction.predictedLow);
    }
    if (prediction.predictedHigh === null || prediction.predictedHigh === undefined) {
      everyRange = false;
    } else {
      totalHigh += Math.round(prediction.predictedHigh);
    }
    if (!prediction.inputsSimulated) allSimulated = false;
  }

  const hasRange = predictedCount > 0 && everyRange && totalHigh > totalLow;
  return {
    totalLeftover,
    totalProduction,
    totalLow: hasRange ? totalLow : null,
    totalHigh: hasRange ? totalHigh : null,
    predictedCount,
    insufficientCount,
    totalCount: items.length,
    allSimulated: predictedCount > 0 && allSimulated,
  };
}

export type PredictionMethod = NonNullable<Prediction['method']>;

export type MethodCopyKey =
  | 'predictions.method.meanLast4'
  | 'predictions.method.weighted'
  | 'predictions.method.ses'
  | 'predictions.method.meanAll'
  | 'predictions.method.lightgbm';

const METHOD_COPY: Record<PredictionMethod, MethodCopyKey> = {
  mean_last4: 'predictions.method.meanLast4',
  weighted: 'predictions.method.weighted',
  ses: 'predictions.method.ses',
  mean_all: 'predictions.method.meanAll',
  lightgbm: 'predictions.method.lightgbm',
};

/** The plain-language explanation key for a method, or null for an older function response. */
export function methodCopyKey(method: PredictionMethod | undefined): MethodCopyKey | null {
  return method ? METHOD_COPY[method] : null;
}
