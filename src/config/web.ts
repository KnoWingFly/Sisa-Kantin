import { Platform } from 'react-native';

/**
 * Public web address of the app (the Vercel URL), without a trailing slash, for example
 * 'https://sisa-kantin.vercel.app'. Email links sent from the native app (sign-up confirmation,
 * password reset) open this site. Not a secret. Leave empty to fall back to the Supabase
 * "Site URL" (Authentication > URL Configuration), which then opens the home page instead.
 */
export const WEB_APP_URL = '';

/** Absolute URL of a web route for links in emails; undefined lets Supabase use its Site URL. */
export function webRouteUrl(path: `/${string}`): string | undefined {
  if (Platform.OS === 'web' && typeof window !== 'undefined')
    return `${window.location.origin}${path}`;
  return WEB_APP_URL ? `${WEB_APP_URL}${path}` : undefined;
}

/** Values Supabase puts in the URL hash of an email link (implicit flow), then clears the hash. */
export function takeAuthHash(): {
  accessToken: string | null;
  refreshToken: string | null;
  type: string | null;
  error: string | null;
} {
  const empty = { accessToken: null, refreshToken: null, type: null, error: null };
  if (Platform.OS !== 'web' || typeof window === 'undefined') return empty;
  const raw = window.location.hash.replace(/^#/, '') || window.location.search.replace(/^\?/, '');
  if (!raw) return empty;
  const params = new URLSearchParams(raw);
  // Tokens never stay in the address bar or browser history.
  window.history.replaceState(null, '', window.location.pathname);
  return {
    accessToken: params.get('access_token'),
    refreshToken: params.get('refresh_token'),
    type: params.get('type'),
    error: params.get('error_description') ?? params.get('error'),
  };
}
