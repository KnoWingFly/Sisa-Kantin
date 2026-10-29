import { FunctionsHttpError } from '@supabase/supabase-js';
import { z } from 'zod';

import { supabase } from '@/lib/supabase';

/** Same caps as the Edge Function; the response is validated again here (untrusted). */
const draftSchema = z
  .object({
    draft: z
      .object({
        name: z.string().min(1).max(80),
        description: z.string().max(300),
        category: z.string().max(40),
      })
      .strict(),
  })
  .strict();

export type ListingDraft = z.infer<typeof draftSchema>['draft'];

const ERROR_CODES = [
  'UNAUTHENTICATED',
  'NOT_ALLOWED',
  'INVALID_INPUT',
  'LIMIT_REACHED',
  'AI_UNAVAILABLE',
  'AI_RATE_LIMITED',
  'AI_INVALID_OUTPUT',
  'UNKNOWN',
] as const;

/**
 * Asks the generate-listing-draft function for a draft from an uploaded photo.
 * Errors are thrown as `{ message: CODE, hint? }` for the shared i18n mapping.
 */
export async function generateListingDraft(photoPath: string): Promise<ListingDraft> {
  const { data, error } = await supabase.functions.invoke('generate-listing-draft', {
    body: { photoPath },
    // The function may take up to ~50 s (25 s per attempt, one retry).
    timeout: 60_000,
  });
  if (error) {
    let code: string = 'AI_UNAVAILABLE';
    let hint: string | undefined;
    if (error instanceof FunctionsHttpError) {
      const response = error.context as Response;
      // The gateway (verify_jwt) rejects an expired session before the function runs,
      // with a body that has no code of ours.
      if (response.status === 401) code = 'UNAUTHENTICATED';
      const body: unknown = await response.json().catch(() => null);
      const parsed = z
        .object({ error: z.enum(ERROR_CODES), hint: z.string().max(40).optional() })
        .safeParse(body);
      if (parsed.success) {
        code = parsed.data.error;
        hint = parsed.data.hint;
      }
    } else if (error.name === 'FunctionsFetchError') {
      code = 'NETWORK';
    }
    throw { message: code, hint };
  }
  const parsed = draftSchema.safeParse(data);
  if (!parsed.success) throw { message: 'AI_INVALID_OUTPUT' };
  return parsed.data.draft;
}
