// Formatting helpers. No Intl anywhere: Hermes (Android) only partly supports it
// (Intl.RelativeTimeFormat is missing and locale options are ignored), so dates use fixed
// UTC+7 arithmetic and month/day names come from i18n. Jakarta has no daylight saving.
import i18n from '@/i18n';

export const APP_TIME_ZONE = 'Asia/Jakarta';
const JAKARTA_OFFSET_MS = 7 * 3_600_000;

type Parts = {
  year: number;
  month: number;
  day: number;
  weekday: number;
  hour: number;
  minute: number;
};

/** Calendar and clock parts of an instant in Jakarta (month 0-11, weekday 0 = Sunday). */
function jakartaParts(ms: number): Parts {
  const d = new Date(ms + JAKARTA_OFFSET_MS);
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth(),
    day: d.getUTCDate(),
    weekday: d.getUTCDay(),
    hour: d.getUTCHours(),
    minute: d.getUTCMinutes(),
  };
}

/** Parts of a "YYYY-MM-DD" calendar date (no time zone involved). */
function dateParts(ymd: string): Parts {
  const [y, m, d] = ymd.split('-').map(Number);
  const t = new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1));
  return {
    year: t.getUTCFullYear(),
    month: t.getUTCMonth(),
    day: t.getUTCDate(),
    weekday: t.getUTCDay(),
    hour: 0,
    minute: 0,
  };
}

const pad2 = (n: number) => String(n).padStart(2, '0');

function names(key: 'monthsShort' | 'monthsLong' | 'weekdays', language: string): string[] {
  return i18n.t(`common.format.${key}`, { lng: language }).split('_');
}

/** Integer IDR, e.g. "Rp 12.000" (non-breaking space so "Rp" never wraps away from the amount). */
export function formatRupiah(amount: number): string {
  const rounded = Math.round(amount);
  return `${rounded < 0 ? '-' : ''}Rp ${groupThousands(Math.abs(rounded), '.')}`;
}

function groupThousands(value: number, separator: string): string {
  return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, separator);
}

/** Price input display: raw digits grouped with dots while typing ("20000" -> "20.000"). */
export function groupDigitsInput(digits: string): string {
  const clean = digits.replace(/\D/g, '').replace(/^0+(?=\d)/, '');
  return clean === '' ? '' : groupThousands(Number(clean), '.');
}

/** Max characters of a grouped price input: 8 digits plus 2 dots ("99.999.999"). */
export const PRICE_INPUT_MAX_LENGTH = 10;

/** Clock time in Asia/Jakarta, e.g. "14.30" (id) or "14:30" (en). */
export function formatTime(iso: string, language: string): string {
  const p = jakartaParts(new Date(iso).getTime());
  return `${pad2(p.hour)}${language === 'en' ? ':' : '.'}${pad2(p.minute)}`;
}

/** Date and time in Asia/Jakarta, e.g. "28 Okt, 14.30" (id) or "28 Oct, 14:30" (en). */
export function formatDateTime(iso: string, language: string): string {
  const p = jakartaParts(new Date(iso).getTime());
  return `${p.day} ${names('monthsShort', language)[p.month] ?? ''}, ${formatTime(iso, language)}`;
}

/** Short date in Asia/Jakarta with the year, e.g. "28 Okt 2026". */
export function formatShortDate(iso: string, language: string): string {
  const p = jakartaParts(new Date(iso).getTime());
  return `${p.day} ${names('monthsShort', language)[p.month] ?? ''} ${p.year}`;
}

export type Countdown = {
  expired: boolean;
  totalSeconds: number;
  hours: number;
  minutes: number;
  seconds: number;
};

/** Time left until `deadline` (ISO string) from `nowMs`, rounded up to whole seconds. Never negative. */
export function countdown(deadline: string, nowMs: number): Countdown {
  const total = Math.max(0, Math.ceil((new Date(deadline).getTime() - nowMs) / 1000));
  return {
    expired: total === 0,
    totalSeconds: total,
    hours: Math.floor(total / 3600),
    minutes: Math.floor((total % 3600) / 60),
    seconds: total % 60,
  };
}

/** Percentage saved versus the normal price, rounded down to a whole percent. */
export function discountPercent(normalPrice: number, discountPrice: number): number {
  if (normalPrice <= 0 || discountPrice >= normalPrice) return 0;
  return Math.floor(((normalPrice - discountPrice) / normalPrice) * 100);
}

/** Pickup codes are shown in two groups of four for readability: "ABCD 2345". */
export function formatPickupCode(code: string): string {
  return code.length === 8 ? `${code.slice(0, 4)} ${code.slice(4)}` : code;
}

/** A Jakarta calendar date ("YYYY-MM-DD") as "Rabu, 28 Oktober" / "Wednesday 28 October". */
export function formatDate(ymd: string, language: string): string {
  const p = dateParts(ymd);
  const weekday = names('weekdays', language)[p.weekday] ?? '';
  const month = names('monthsLong', language)[p.month] ?? '';
  return language === 'en' ? `${weekday} ${p.day} ${month}` : `${weekday}, ${p.day} ${month}`;
}

/** Whole numbers with the language's grouping ("10.000" / "10,000"). */
export function formatCount(value: number, language: string): string {
  const rounded = Math.round(value);
  const grouped = groupThousands(Math.abs(rounded), language === 'en' ? ',' : '.');
  return rounded < 0 ? `-${grouped}` : grouped;
}

/**
 * Portions are shown as whole numbers (display only: stored and API values stay
 * exact). No locale options and no Intl, so Hermes and web agree.
 */
export function formatPortions(value: number): string {
  return String(Math.round(value));
}

/** Calendar date in Asia/Jakarta as "YYYY-MM-DD". */
export function jakartaDate(ms: number): string {
  const p = jakartaParts(ms);
  return `${p.year}-${pad2(p.month + 1)}-${pad2(p.day)}`;
}

/** The instant of HH:MM on a Jakarta calendar date. */
export function jakartaInstant(ymd: string, hours: number, minutes: number): Date {
  return new Date(`${ymd}T${pad2(hours)}:${pad2(minutes)}:00+07:00`);
}

/** True when the ISO time falls on today's Jakarta date. */
export function isTodayInJakarta(iso: string, nowMs: number): boolean {
  return jakartaDate(new Date(iso).getTime()) === jakartaDate(nowMs);
}

/** Up to 2 decimals with the language's separators ("3,75" / "3.75"). */
export function formatDecimal(value: number, language: string): string {
  const rounded = Math.round(value * 100) / 100;
  const negative = rounded < 0;
  const [int = '0', frac = ''] = Math.abs(rounded).toFixed(2).split('.');
  const trimmed = frac.replace(/0+$/, '');
  const whole = formatCount(Number(int), language);
  const text = trimmed ? `${whole}${language === 'en' ? '.' : ','}${trimmed}` : whole;
  return negative ? `-${text}` : text;
}

/** Weekday name of a Jakarta calendar date ("Kamis" / "Thursday"). */
export function formatWeekday(ymd: string, language: string): string {
  return names('weekdays', language)[dateParts(ymd).weekday] ?? '';
}

/** Short weekday names Sunday-first ("Min".."Sab" / "Sun".."Sat"). */
export function weekdayShort(ymd: string, language: string): string {
  return (
    i18n.t('common.format.weekdaysShort', { lng: language }).split('_')[dateParts(ymd).weekday] ??
    ''
  );
}

/**
 * "baru saja", "5 menit lalu", "2 jam lalu", "kemarin", "3 hari lalu"; older than 30 days: a date.
 * Built from i18n count keys (no Intl.RelativeTimeFormat, which Hermes lacks).
 */
export function formatRelative(iso: string, language: string, nowMs: number = Date.now()): string {
  const ms = new Date(iso).getTime();
  const diffSec = Math.max(0, Math.round((nowMs - ms) / 1000));
  const t = (
    key: 'justNow' | 'minutesAgo' | 'hoursAgo' | 'yesterday' | 'daysAgo',
    count?: number,
  ) => i18n.t(`common.relative.${key}`, { lng: language, count });
  if (diffSec < 60) return t('justNow');
  if (diffSec < 3600) return t('minutesAgo', Math.floor(diffSec / 60));
  const days = dayDiff(jakartaDate(ms), jakartaDate(nowMs));
  if (days === 0) return t('hoursAgo', Math.floor(diffSec / 3600));
  if (days === 1) return t('yesterday');
  if (days < 30) return t('daysAgo', days);
  return formatShortDate(iso, language);
}

function dayDiff(fromYmd: string, toYmd: string): number {
  const a = dateParts(fromYmd);
  const b = dateParts(toYmd);
  return Math.round(
    (Date.UTC(b.year, b.month, b.day) - Date.UTC(a.year, a.month, a.day)) / 86_400_000,
  );
}
