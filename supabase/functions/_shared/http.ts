/**
 * Small HTTP helpers shared by the Edge Functions. No imports, no Deno APIs:
 * runs in Deno and in Jest alike.
 */

export const TOO_LARGE = Symbol('too-large');
export const BAD_JSON = Symbol('bad-json');

export function json(status: number, body: unknown, cors: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, 'Content-Type': 'application/json' },
  });
}

/**
 * Reads at most `maxBytes` from a request (or response) stream and stops as soon as the limit
 * is passed, so a chunked or lying client cannot make the function buffer more.
 * Returns the parsed JSON ({} for an empty body), TOO_LARGE or BAD_JSON.
 */
export async function readJsonBody(
  req: Pick<Request, 'headers' | 'body'>,
  maxBytes: number,
): Promise<unknown | typeof TOO_LARGE | typeof BAD_JSON> {
  const declaredHeader = req.headers.get('content-length');
  if (declaredHeader !== null) {
    const declared = Number(declaredHeader);
    if (!Number.isInteger(declared) || declared < 0) return BAD_JSON;
    if (declared > maxBytes) return TOO_LARGE;
  }
  if (!req.body) return {};
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      return TOO_LARGE;
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  const text = new TextDecoder().decode(bytes);
  if (text.trim() === '') return {};
  try {
    return JSON.parse(text);
  } catch {
    return BAD_JSON;
  }
}

/** True when the request declares a JSON body. */
export function isJsonRequest(req: Request): boolean {
  return (req.headers.get('content-type') ?? '').toLowerCase().startsWith('application/json');
}

/** True when the Authorization header carries a Bearer token. */
export function hasBearer(req: Request): boolean {
  return /^Bearer\s+\S+$/i.test(req.headers.get('authorization') ?? '');
}

/** Today's calendar date in Asia/Jakarta ("YYYY-MM-DD"). */
export function todayInJakarta(now: Date = new Date()): string {
  // Jakarta is UTC+7 all year; plain arithmetic instead of Intl.
  return new Date(now.getTime() + 7 * 3_600_000).toISOString().slice(0, 10);
}

/** True for the local stack's own URLs (inside the edge runtime it is http://kong:8000). */
export function isLocalSupabaseUrl(url: string): boolean {
  return /^https?:\/\/(localhost|127\.0\.0\.1|kong|host\.docker\.internal)(:\d+)?(\/|$)/i.test(url);
}

/** A dev server on this machine (Expo web on http://localhost:8081 and the like). */
export function isLocalDevOrigin(origin: string): boolean {
  return /^http:\/\/(localhost|127\.0\.0\.1)(:\d{1,5})?$/i.test(origin);
}

/**
 * CORS headers: ALLOWED_ORIGINS (comma-separated) limits which sites may call a
 * function. When it is empty, any origin may call the local stack, but a hosted
 * project fails closed (no Allow-Origin header, so browsers block the call).
 * A local dev origin (http://localhost:<port>, http://127.0.0.1:<port>) is always
 * echoed, so `expo start --web` can talk to the hosted project.
 * These are bearer-token APIs without cookies, so CORS is defence in depth.
 */
export function corsHeadersFor(
  origin: string,
  allowedOrigins: string,
  supabaseUrl: string,
): Record<string, string> {
  const allowed = allowedOrigins
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  const allowOrigin = isLocalDevOrigin(origin)
    ? origin
    : allowed.length === 0
      ? isLocalSupabaseUrl(supabaseUrl)
        ? '*'
        : null
      : allowed.includes(origin)
        ? origin
        : (allowed[0] ?? null);
  return {
    ...(allowOrigin ? { 'Access-Control-Allow-Origin': allowOrigin } : {}),
    'Access-Control-Allow-Headers':
      'authorization, x-client-info, apikey, content-type, x-retry-count',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  };
}
