import { FunctionsHttpError } from '@supabase/supabase-js';
import { z } from 'zod';

import { supabase } from '@/lib/supabase';

/** Response of the predict-surplus Edge Function, validated before use. */
const predictionSchema = z.object({
  predictedLeftover: z.number().min(0),
  suggestedProduction: z.number().int().min(0),
  suggestedDiscountPercent: z.union([z.literal(20), z.literal(30), z.literal(40), z.literal(50)]),
  sampleCount: z.number().int().min(1),
  usedFallback: z.boolean(),
  inputsSimulated: z.boolean(),
  // Optional so a not-yet-redeployed baseline-v1 function still parses (it has neither field).
  method: z.enum(['mean_last4', 'weighted', 'ses', 'mean_all', 'lightgbm']).optional(),
  backtestMae: z.number().min(0).nullable().optional(),
  // ml-v1 quantile range. Null (or absent on an older function) means "no range line".
  predictedLow: z.number().min(0).nullable().optional(),
  predictedHigh: z.number().min(0).nullable().optional(),
  modelVersion: z.string().max(40),
});

const responseSchema = z.object({
  targetDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  modelVersion: z.string().max(40),
  items: z
    .array(
      z.object({
        menuItemId: z.uuid(),
        name: z.string().max(120),
        normalPrice: z.number().int().positive(),
        prediction: predictionSchema.nullable(),
      }),
    )
    .max(200),
});

export type PredictionsResponse = z.infer<typeof responseSchema>;
export type ItemPrediction = PredictionsResponse['items'][number];

const FUNCTION_ERRORS = ['NOT_ALLOWED', 'UNAUTHENTICATED', 'INVALID_INPUT', 'UNKNOWN'] as const;

export const predictionKeys = { tomorrow: ['canteen', 'predictions'] as const };

/**
 * Runs the statistical predictor (stat-v2) for the caller's canteen (default: tomorrow in
 * Jakarta). Errors are rethrown as `{ message: CODE }` so the shared RPC error
 * mapping turns them into translated text.
 */
export async function fetchPredictions(): Promise<PredictionsResponse> {
  const { data, error } = await supabase.functions.invoke('predict-surplus', {
    body: {},
    timeout: 30_000,
  });
  if (error) {
    let code = 'UNKNOWN';
    if (error instanceof FunctionsHttpError) {
      const response = error.context as Response;
      // The gateway (verify_jwt) rejects an expired session before the function runs.
      if (response.status === 401) code = 'UNAUTHENTICATED';
      const body: unknown = await response.json().catch(() => null);
      const parsed = z.object({ error: z.enum(FUNCTION_ERRORS) }).safeParse(body);
      // The screen has no inputs, so a rejected request is reported as "could not calculate".
      if (parsed.success) {
        code = parsed.data.error === 'INVALID_INPUT' ? 'PREDICTION_FAILED' : parsed.data.error;
      }
    } else if (error.name === 'FunctionsFetchError') {
      code = 'NETWORK';
    }
    throw { message: code };
  }
  const parsed = responseSchema.safeParse(data);
  if (!parsed.success) throw { message: 'UNKNOWN' };
  return parsed.data;
}

/** Discount price for a suggested percentage, rounded down to Rp 100 and always below normal. */
export function priceForDiscount(normalPrice: number, percent: number): number {
  const raw = Math.floor((normalPrice * (100 - percent)) / 100 / 100) * 100;
  return Math.max(0, Math.min(raw, normalPrice - 100));
}
