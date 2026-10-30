import type { TFunction } from 'i18next';

/**
 * Supabase Auth limit windows (defaults, the same locally in supabase/config.toml
 * [auth.rate_limit] and on hosted projects): sign-ins + sign-ups are counted per
 * IP address over 5 minutes, confirmation e-mails per hour. The API does not say
 * how long is left, so the message names the window (the longest wait).
 */
export const AUTH_RATE_WINDOW_MINUTES = 5;
export const EMAIL_RATE_WINDOW_MINUTES = 60;

type AuthErrorKey =
  | 'auth.errors.invalidCredentials'
  | 'auth.errors.userExists'
  | 'auth.errors.weakPassword'
  | 'auth.errors.rateLimited'
  | 'auth.errors.emailRateLimited'
  | 'auth.errors.network'
  | 'auth.errors.emailNotConfirmed'
  | 'auth.errors.signupDisabled'
  | 'auth.errors.invalidEmail'
  | 'auth.errors.accountDisabled'
  | 'auth.errors.samePassword'
  | 'auth.errors.unknown';

/**
 * Maps a Supabase Auth error to a stable i18n key. Uses the error `code` from
 * the Auth API (never the raw message, which is English-only and may change).
 */
export function authErrorKey(error: unknown): AuthErrorKey {
  if (typeof error !== 'object' || error === null) return 'auth.errors.unknown';
  const code = 'code' in error && typeof error.code === 'string' ? error.code : undefined;
  const name = 'name' in error && typeof error.name === 'string' ? error.name : undefined;

  switch (code) {
    case 'invalid_credentials':
      return 'auth.errors.invalidCredentials';
    case 'user_already_exists':
    case 'email_exists':
      return 'auth.errors.userExists';
    case 'same_password':
      return 'auth.errors.samePassword';
    case 'user_banned':
      return 'auth.errors.accountDisabled';
    case 'weak_password':
      return 'auth.errors.weakPassword';
    case 'over_request_rate_limit':
      return 'auth.errors.rateLimited';
    case 'over_email_send_rate_limit':
      return 'auth.errors.emailRateLimited';
    case 'email_not_confirmed':
      return 'auth.errors.emailNotConfirmed';
    case 'signup_disabled':
    case 'email_provider_disabled':
      return 'auth.errors.signupDisabled';
    case 'email_address_invalid':
    case 'email_address_not_authorized':
      return 'auth.errors.invalidEmail';
    default:
      break;
  }
  if (name === 'AuthRetryableFetchError' || name === 'TypeError') {
    return 'auth.errors.network';
  }
  return 'auth.errors.unknown';
}

/** Translated text for an Auth error, with the wait time for rate limits. */
export function authErrorText(t: TFunction, error: unknown): string {
  const key = authErrorKey(error);
  if (key === 'auth.errors.rateLimited') {
    return t(key, { count: AUTH_RATE_WINDOW_MINUTES });
  }
  if (key === 'auth.errors.emailRateLimited') {
    return t(key, { count: EMAIL_RATE_WINDOW_MINUTES });
  }
  return t(key);
}
