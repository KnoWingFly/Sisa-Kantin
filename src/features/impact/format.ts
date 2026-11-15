import i18n from '@/i18n';
import { formatShortDate } from '@/lib/format';

const DAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const;

export type DayKey = (typeof DAY_KEYS)[number];

/** Weekday key of a Jakarta calendar date ("YYYY-MM-DD"). */
export function dayKeyOf(ymd: string): DayKey {
  return DAY_KEYS[new Date(`${ymd}T12:00:00Z`).getUTCDay()] ?? 'mon';
}

/**
 * A Mon–Sun week as "9–15 November 2026" / "9–15 Nov 2026". Same month and year collapse to one
 * month name; anything else keeps both short dates (the range never splits across years here, but
 * the fallback stays correct if it ever does).
 */
export function formatWeekRange(start: string, end: string, language: string): string {
  const s = new Date(`${start}T12:00:00Z`);
  const e = new Date(`${end}T12:00:00Z`);
  if (s.getUTCFullYear() !== e.getUTCFullYear() || s.getUTCMonth() !== e.getUTCMonth()) {
    return `${formatShortDate(start, language)} – ${formatShortDate(end, language)}`;
  }
  const months = i18n.t('common.format.monthsLong', { lng: language }).split('_');
  const month = months[e.getUTCMonth()] ?? '';
  return `${s.getUTCDate()}–${e.getUTCDate()} ${month} ${e.getUTCFullYear()}`;
}

/** A stem's visible share (0..1) against the busiest day; any nonzero day stays visible. */
export function stemShare(portions: number, busiest: number): number {
  if (portions <= 0) return 0;
  return 0.18 + (portions / Math.max(1, busiest)) * 0.82;
}
