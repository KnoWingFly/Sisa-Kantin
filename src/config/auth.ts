/**
 * Canteen and admin staff sign in with an "ID login" (for example `kantin-a`). Supabase Auth needs an
 * email, so a value without "@" gets "@" + CANTEEN_LOGIN_DOMAIN appended. The Edge Functions use the
 * same constant (supabase/functions/_shared/admin/common.ts); tests/functions/login-domain.test.ts
 * keeps the two equal. A reserved test domain: no mailbox exists and no email is ever sent.
 */
export const CANTEEN_LOGIN_DOMAIN = 'canteen.test';

/** Shape of an ID login: lowercase letters, digits, dot, dash, underscore; 3 to 32 characters. */
export const LOGIN_ID_PATTERN = /^[a-z0-9][a-z0-9._-]{2,31}$/;

export function isLoginId(value: string): boolean {
  return LOGIN_ID_PATTERN.test(value);
}

/** The email Supabase Auth sees for a login field value (an email stays as typed, trimmed). */
export function loginEmail(value: string): string {
  const trimmed = value.trim();
  return trimmed.includes('@') ? trimmed : `${trimmed.toLowerCase()}@${CANTEEN_LOGIN_DOMAIN}`;
}

/** The ID login shown for an account: the part before the internal domain, else the email. */
export function displayLogin(email: string | null | undefined): string {
  if (!email) return '';
  const suffix = `@${CANTEEN_LOGIN_DOMAIN}`;
  return email.endsWith(suffix) ? email.slice(0, -suffix.length) : email;
}
