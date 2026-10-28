type AuthErrorKey =
  | 'auth.errors.invalidCredentials'
  | 'auth.errors.userExists'
  | 'auth.errors.weakPassword'
  | 'auth.errors.rateLimited'
  | 'auth.errors.network'
  | 'auth.errors.emailNotConfirmed'
  | 'auth.errors.signupDisabled'
  | 'auth.errors.invalidEmail'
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
    case 'weak_password':
      return 'auth.errors.weakPassword';
    case 'over_request_rate_limit':
    case 'over_email_send_rate_limit':
      return 'auth.errors.rateLimited';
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
