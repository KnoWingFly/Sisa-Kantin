import type { z } from 'zod';

export type FieldErrors<T, K extends string> = Partial<Record<keyof T, K>>;

/**
 * Flattens Zod issues into one i18n key per field (first issue wins). Schemas use
 * i18n keys as their messages; any message not in `allowed` maps to `fallback`.
 */
export function fieldErrorsFrom<T, K extends string>(
  error: z.ZodError<T>,
  allowed: readonly K[],
  fallback: K,
): FieldErrors<T, K> {
  const out: Partial<Record<string, K>> = {};
  for (const issue of error.issues) {
    const field = issue.path[0];
    if (typeof field === 'string' && !(field in out)) {
      const message = allowed.find((key) => key === issue.message);
      out[field] = message ?? fallback;
    }
  }
  return out as FieldErrors<T, K>;
}
