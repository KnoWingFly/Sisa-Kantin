// generate-menu-draft: turns a canteen's uploaded menu photo into an editable DRAFT
// (name, description, category) using Gemini Flash. Never saves or publishes anything.
// - JWT verified by the platform and again here; canteen role and an active canteen required.
// - The photo is downloaded with the caller's JWT (storage RLS applies) and must
//   be in the caller's own canteen folder.
// - GEMINI_API_KEY / GEMINI_MODEL are Supabase secrets, read only here.
// - Usage rows (daily limit) are written server-side; API users can't read or write them.
// - No prompts, keys, tokens or model output are logged.
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import {
  handleDraftRequest,
  QUOTA_KIND,
  type DraftCaller,
  type DraftDeps,
} from '../_shared/ai/menuDraft.ts';
import { corsHeadersFor, TOO_LARGE } from '../_shared/http.ts';

const DB_DEADLINE_MS = 10_000;

/**
 * An inactive canteen has no staff identity: the canteens policy hides it from its own staff,
 * so a missing row means "inactive" and the handler answers 403 (canteenId null).
 */
async function activeCanteenId(
  client: SupabaseClient,
  role: string,
  canteenId: string | null,
): Promise<string | null> {
  if (role !== 'canteen' || !canteenId) return canteenId;
  const { data, error } = await client
    .from('canteens')
    .select('id')
    .eq('id', canteenId)
    .eq('is_active', true)
    .maybeSingle();
  return error || !data ? null : canteenId;
}

function depsFor(req: Request): DraftDeps {
  const dbDeadline = AbortSignal.timeout(DB_DEADLINE_MS);
  const fetchWithDeadline: typeof fetch = (input, init) =>
    fetch(input, { ...init, signal: dbDeadline });

  const authorization = req.headers.get('authorization') ?? '';
  const token = authorization.replace(/^Bearer\s+/i, '');
  const url = Deno.env.get('SUPABASE_URL') ?? '';
  const userClient = createClient(url, Deno.env.get('SUPABASE_ANON_KEY') ?? '', {
    global: { headers: { Authorization: authorization }, fetch: fetchWithDeadline },
    auth: { persistSession: false, autoRefreshToken: false },
  });

  return {
    corsHeaders: corsHeadersFor(
      req.headers.get('origin') ?? '',
      Deno.env.get('ALLOWED_ORIGINS') ?? '',
      url,
    ),
    fetch, // the Gemini call sets its own 25 s timeout
    apiKey: Deno.env.get('GEMINI_API_KEY') ?? '',
    model: Deno.env.get('GEMINI_MODEL') ?? '',
    async getCaller(): Promise<DraftCaller | null> {
      const { data, error } = await userClient.auth.getUser(token);
      if (error || !data.user) return null;
      const { data: profile, error: profileError } = await userClient
        .from('profiles')
        .select('role, canteen_id, preferred_language')
        .eq('id', data.user.id)
        .single();
      if (profileError || !profile) return null;
      return {
        userId: data.user.id,
        role: profile.role,
        canteenId: await activeCanteenId(userClient, profile.role, profile.canteen_id),
        language: profile.preferred_language === 'en' ? 'en' : 'id',
      };
    },
    async claimUsage(userId, limit) {
      // Atomic count-and-insert under a per-user lock (see 20261126000100_ai_menu_draft.sql).
      const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '', {
        global: { fetch: fetchWithDeadline },
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const { data, error } = await admin.rpc('consume_ai_quota', {
        p_user_id: userId,
        p_kind: QUOTA_KIND,
        p_limit: limit,
      });
      if (error || typeof data !== 'boolean') throw new Error('usage');
      return data;
    },
    async downloadPhoto(path, maxBytes) {
      const { data, error } = await userClient.storage.from('listing-photos').download(path);
      if (error || !data) return null;
      // Checked before copying the bytes (the bucket limit is 2 MiB, but don't rely on it).
      if (data.size > maxBytes) return TOO_LARGE;
      return new Uint8Array(await data.arrayBuffer());
    },
  };
}

Deno.serve((req) => handleDraftRequest(req, depsFor(req)));
