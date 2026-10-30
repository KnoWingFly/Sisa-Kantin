/**
 * Shared pieces of the admin Edge Functions (create canteen, reset password, set active).
 * Only these functions use the service-role key. Every request is checked in this order:
 * method, bearer token, JSON body size and shape (Zod), verified JWT, profile role = admin.
 * Passwords are never logged and never written to the audit log.
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';

import {
  BAD_JSON,
  corsHeadersFor,
  hasBearer,
  isJsonRequest,
  readJsonBody,
  TOO_LARGE,
} from '../http.ts';

/**
 * Staff sign in with an "ID login". Auth needs an email, so the internal address is
 * loginId + "@" + this domain. Must equal CANTEEN_LOGIN_DOMAIN in src/config/auth.ts.
 * A reserved test domain: no real mailbox exists and no email is ever sent.
 */
export const CANTEEN_LOGIN_DOMAIN = 'canteen.test';

export const LOGIN_ID_PATTERN = /^[a-z0-9][a-z0-9._-]{2,31}$/;
export const MIN_PASSWORD_LENGTH = 10;
export const MAX_PASSWORD_LENGTH = 72; // bcrypt input limit
export const MAX_BODY_BYTES = 2048;
/** "Banned forever" for the auth admin API (100 years). */
export const BAN_FOREVER = '876000h';
export const BAN_NONE = 'none';
const REQUEST_DEADLINE_MS = 15_000;

/** No 0/O/1/l/I: easy to read aloud and to type from a screen. */
const PASSWORD_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';

export function internalEmail(loginId: string): string {
  return `${loginId}@${CANTEEN_LOGIN_DOMAIN}`;
}

/** Secure random password (rejection sampling, so every character is uniformly likely). */
export function generatePassword(length = 14): string {
  const limit = 256 - (256 % PASSWORD_ALPHABET.length);
  let out = '';
  while (out.length < length) {
    const bytes = new Uint8Array(length * 2);
    crypto.getRandomValues(bytes);
    for (const byte of bytes) {
      if (byte < limit && out.length < length) out += PASSWORD_ALPHABET[byte % PASSWORD_ALPHABET.length];
    }
  }
  return out;
}

/** Length is checked by assertStrongPassword so a short password gets WEAK_PASSWORD, not a generic error. */
export const passwordSchema = z
  .string()
  .max(MAX_PASSWORD_LENGTH)
  .refine((v) => new TextEncoder().encode(v).length <= MAX_PASSWORD_LENGTH); // bcrypt counts bytes

export function assertStrongPassword(password: string): void {
  if (password.length < MIN_PASSWORD_LENGTH) throw new AdminError('WEAK_PASSWORD');
}

export type AdminErrorCode =
  | 'UNAUTHENTICATED'
  | 'NOT_ADMIN'
  | 'INVALID_INPUT'
  | 'VALIDATION_ERROR'
  | 'WEAK_PASSWORD'
  | 'LOGIN_ID_TAKEN'
  | 'CANTEEN_NOT_FOUND'
  | 'ACCOUNT_NOT_FOUND'
  | 'AUTH_CREATE_FAILED'
  | 'AUTH_UPDATE_FAILED'
  | 'UNKNOWN';

const STATUS: Record<AdminErrorCode, number> = {
  UNAUTHENTICATED: 401,
  NOT_ADMIN: 403,
  INVALID_INPUT: 400,
  VALIDATION_ERROR: 400,
  WEAK_PASSWORD: 400,
  LOGIN_ID_TAKEN: 409,
  CANTEEN_NOT_FOUND: 404,
  ACCOUNT_NOT_FOUND: 404,
  AUTH_CREATE_FAILED: 502,
  AUTH_UPDATE_FAILED: 502,
  UNKNOWN: 500,
};

export class AdminError extends Error {
  constructor(
    readonly code: AdminErrorCode,
    readonly extra: Record<string, unknown> = {},
  ) {
    super(code);
  }
}

export type AdminContext = {
  actorId: string;
  /** Carries the caller's JWT: used to call admin RPCs, so the database checks the role again. */
  user: SupabaseClient;
  /** Service role. Never exposed; only used for auth admin calls and audited writes. */
  service: SupabaseClient;
};

function respond(body: unknown, status: number, cors: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

export function serveAdmin<S extends z.ZodType>(
  schema: S,
  handle: (ctx: AdminContext, body: z.infer<S>) => Promise<{ status: number; body: unknown }>,
): void {
  Deno.serve(async (req) => {
    const url = Deno.env.get('SUPABASE_URL') ?? '';
    const cors = corsHeadersFor(
      req.headers.get('origin') ?? '',
      Deno.env.get('ALLOWED_ORIGINS') ?? '',
      url,
    );
    const fail = (code: AdminErrorCode, extra: Record<string, unknown> = {}) =>
      respond({ error: code, ...extra }, STATUS[code], cors);

    if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
    if (req.method !== 'POST') return fail('INVALID_INPUT');
    if (!hasBearer(req)) return fail('UNAUTHENTICATED');
    if (!isJsonRequest(req)) return fail('INVALID_INPUT');
    const raw = await readJsonBody(req, MAX_BODY_BYTES);
    if (raw === TOO_LARGE || raw === BAD_JSON) return fail('INVALID_INPUT');

    try {
      const authorization = req.headers.get('authorization') ?? '';
      const deadline = AbortSignal.timeout(REQUEST_DEADLINE_MS);
      const fetchWithDeadline: typeof fetch = (input, init) =>
        fetch(input, { ...init, signal: deadline });
      const user = createClient(url, Deno.env.get('SUPABASE_ANON_KEY') ?? '', {
        global: { headers: { Authorization: authorization }, fetch: fetchWithDeadline },
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const { data, error } = await user.auth.getUser(authorization.replace(/^Bearer\s+/i, ''));
      if (error || !data.user) return fail('UNAUTHENTICATED');
      const { data: profile, error: profileError } = await user
        .from('profiles')
        .select('role')
        .eq('id', data.user.id)
        .single();
      if (profileError || profile?.role !== 'admin') return fail('NOT_ADMIN');

      // The role is checked before the body is interpreted, so non-admins learn nothing.
      const body = schema.safeParse(raw);
      if (!body.success) return fail('VALIDATION_ERROR');

      const service = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '', {
        global: { fetch: fetchWithDeadline },
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const result = await handle({ actorId: data.user.id, user, service }, body.data);
      return respond(result.body, result.status, cors);
    } catch (e) {
      if (e instanceof AdminError) return fail(e.code, e.extra);
      // Never echo internal errors (they may contain SQL, tokens or passwords).
      return fail('UNKNOWN');
    }
  });
}

/** Maps an RPC error (the exception message is a stable code) to an AdminError. */
export function rpcFailure(error: { message?: string } | null): AdminError {
  const message = error?.message ?? '';
  if (message === 'NOT_ADMIN') return new AdminError('NOT_ADMIN');
  if (message === 'CANTEEN_NOT_FOUND') return new AdminError('CANTEEN_NOT_FOUND');
  if (message === 'VALIDATION_ERROR') return new AdminError('VALIDATION_ERROR');
  return new AdminError('UNKNOWN');
}

export function isWeakPassword(error: { code?: string } | null): boolean {
  return error?.code === 'weak_password';
}
