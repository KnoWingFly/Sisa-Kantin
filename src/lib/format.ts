export const APP_TIME_ZONE = 'Asia/Jakarta';

function localeFor(language: string): string {
  return language === 'en' ? 'en-GB' : 'id-ID';
}

/** Integer IDR, e.g. "Rp 12.000" (non-breaking space so "Rp" never wraps away from the amount). */
export function formatRupiah(amount: number): string {
  const rounded = Math.round(amount);
  const grouped = Math.abs(rounded)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${rounded < 0 ? '-' : ''}Rp\u00A0${grouped}`;
}

/** Clock time in Asia/Jakarta, e.g. "14.30" (id) or "14:30" (en). */
export function formatTime(iso: string, language: string): string {
  return new Intl.DateTimeFormat(localeFor(language), {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: APP_TIME_ZONE,
  }).format(new Date(iso));
}

/** Date and time in Asia/Jakarta, e.g. "28 Okt, 14.30" (id) or "28 Oct, 14:30" (en). */
export function formatDateTime(iso: string, language: string): string {
  return new Intl.DateTimeFormat(localeFor(language), {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: APP_TIME_ZONE,
  }).format(new Date(iso));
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
  return new Intl.DateTimeFormat(localeFor(language), {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: APP_TIME_ZONE,
  }).format(new Date(`${ymd}T12:00:00+07:00`));
}

/** Whole numbers with the language's grouping ("10.000" / "10,000"). */
export function formatCount(value: number, language: string): string {
  return new Intl.NumberFormat(localeFor(language), { maximumFractionDigits: 0 }).format(value);
}

/** True when the ISO time falls on today's Jakarta date. */
export function isTodayInJakarta(iso: string, nowMs: number): boolean {
  const day = (ms: number) =>
    new Intl.DateTimeFormat('en-CA', { timeZone: APP_TIME_ZONE }).format(new Date(ms));
  return day(new Date(iso).getTime()) === day(nowMs);
}

/** Up to 2 decimals with the language's separators ("3,75" / "3.75"). */
export function formatDecimal(value: number, language: string): string {
  return new Intl.NumberFormat(localeFor(language), { maximumFractionDigits: 2 }).format(value);
}

/** Weekday name of a Jakarta calendar date ("Kamis" / "Thursday"). */
export function formatWeekday(ymd: string, language: string): string {
  return new Intl.DateTimeFormat(localeFor(language), {
    weekday: 'long',
    timeZone: APP_TIME_ZONE,
  }).format(new Date(`${ymd}T12:00:00+07:00`));
}
