import { formatRelative } from '@/lib/format';

/** "5 menit lalu" / "5 minutes ago", per language; falls back to a date for old entries. No Intl. */
export function relativeTime(iso: string, language: string, nowMs: number = Date.now()): string {
  return formatRelative(iso, language, nowMs);
}
