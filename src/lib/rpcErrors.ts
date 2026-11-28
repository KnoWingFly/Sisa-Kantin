import type { TFunction } from 'i18next';

/** Stable error codes raised by database RPCs (exception message, SQLSTATE P0001). */
export const RPC_ERROR_CODES = [
  'NOT_ALLOWED',
  'NOT_ADMIN',
  'CANTEEN_NOT_FOUND',
  'ACCOUNT_NOT_FOUND',
  'VALIDATION_ERROR',
  'LOGIN_ID_TAKEN',
  'WEAK_PASSWORD',
  'AUTH_CREATE_FAILED',
  'AUTH_UPDATE_FAILED',
  'NOT_FOUND',
  'INVALID_INPUT',
  'INVALID_QUANTITY',
  'INVALID_PRICE',
  'INVALID_STATUS',
  'INSUFFICIENT_STOCK',
  'LISTING_CLOSED',
  'DEADLINE_PASSED',
  'LIMIT_REACHED',
  'INVALID_CODE',
  'ALREADY_PICKED_UP',
  'UNAUTHENTICATED',
  'PREDICTION_FAILED',
  'NETWORK',
  'MENU_HAS_ACTIVE_LISTING',
  'CATEGORY_NAME_INVALID',
  'CATEGORY_EXISTS',
  'CATEGORY_LIMIT',
  'CATEGORY_IN_USE',
  'CATEGORY_DEFAULT_LOCKED',
  'CATEGORY_NOT_FOUND',
  'BOOKMARK_LIMIT',
  'AI_UNAVAILABLE',
  'AI_RATE_LIMITED',
  'AI_INVALID_OUTPUT',
] as const;

/**
 * Some codes carry a HINT naming the exact rule (e.g. LIMIT_REACHED + ACTIVE_ORDERS).
 * Each known code+hint pair has its own message; unknown hints fall back to the code.
 */
const HINTED = {
  LIMIT_REACHED: [
    'ACTIVE_ORDERS',
    'PORTIONS_PER_ORDER',
    'DAILY_ORDERS',
    'NO_SHOWS',
    'DAILY_CANCELS',
    'ACTIVE_LISTINGS',
    'AI_DAILY',
  ],
  INVALID_INPUT: [
    'PHOTO_MISSING',
    'PHOTO_TOO_LARGE',
    'PHOTO_TYPE',
    'DEADLINE_TOO_SOON',
    'DEADLINE_TOO_FAR',
    'MENU_ITEM_INACTIVE',
    'TEXT_TOO_LONG',
    'LOG_DATE',
    'SOLD_GT_PRODUCED',
    'DUPLICATE_ITEM',
    'COOKED_AT_RANGE',
    'CONSUME_BY_RANGE',
    'DEADLINE_AFTER_CONSUME_BY',
    'QUERY_TOO_LONG',
  ],
  INVALID_QUANTITY: ['QUANTITY_BELOW_COMMITTED'],
} as const;

type Hinted = {
  [C in keyof typeof HINTED]: `errors.${C}_${(typeof HINTED)[C][number]}`;
}[keyof typeof HINTED];

export type RpcErrorCode = (typeof RPC_ERROR_CODES)[number];
export type RpcErrorKey = `errors.${RpcErrorCode}` | Hinted | 'errors.NETWORK' | 'errors.UNKNOWN';

/** Limits enforced by the DB (CLAUDE.md / migrations); only used to fill messages. */
const MESSAGE_PARAMS = {
  max: 3,
  maxPerDay: 10,
  maxCancels: 5,
  maxNoShows: 3,
  maxListings: 50,
  maxCategories: 12,
  maxBookmarks: 50,
  maxAi: 10,
};

function field(error: unknown, name: 'message' | 'hint' | 'code'): string | null {
  if (typeof error !== 'object' || error === null || !(name in error)) return null;
  const value = (error as Record<string, unknown>)[name];
  return typeof value === 'string' ? value : null;
}

export function rpcErrorCode(error: unknown): RpcErrorCode | null {
  const message = field(error, 'message');
  return RPC_ERROR_CODES.find((code) => code === message) ?? null;
}

/** Maps any RPC/PostgREST error to an i18n key. Raw server messages are never shown. */
export function rpcErrorKey(error: unknown): RpcErrorKey {
  const code = rpcErrorCode(error);
  if (code === 'LIMIT_REACHED' || code === 'INVALID_INPUT' || code === 'INVALID_QUANTITY') {
    const allowed: readonly string[] = HINTED[code];
    const hint = field(error, 'hint');
    if (hint && allowed.includes(hint)) return `errors.${code}_${hint}` as Hinted;
  }
  if (code) return `errors.${code}`;
  // PostgREST rejects an expired or invalid session with PGRST301-303 ("JWT expired").
  if (
    /^PGRST30[1-3]$/.test(field(error, 'code') ?? '') ||
    /JWT expired/i.test(field(error, 'message') ?? '')
  ) {
    return 'errors.UNAUTHENTICATED';
  }
  if (/fetch|network|timed out/i.test(field(error, 'message') ?? '')) return 'errors.NETWORK';
  return 'errors.UNKNOWN';
}

/** Translated, user-facing text for an RPC error. */
export function rpcErrorText(t: TFunction, error: unknown): string {
  return t(rpcErrorKey(error), MESSAGE_PARAMS);
}
