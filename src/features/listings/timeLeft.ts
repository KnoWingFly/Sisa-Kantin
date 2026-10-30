import type { TFunction } from 'i18next';

import { countdown } from '@/lib/format';

/** "45 menit lagi" / "1 jam 5 menit lagi" / "Batas waktu ambil sudah lewat". */
export function timeLeftText(t: TFunction, deadline: string, nowMs: number): string {
  const left = countdown(deadline, nowMs);
  if (left.expired) return t('listings.countdownExpired');
  if (left.hours > 0)
    return t('listings.countdownHours', { hours: left.hours, minutes: left.minutes });
  return t('listings.minutesLeft', {
    count: Math.max(1, left.minutes + (left.seconds > 0 ? 1 : 0)),
  });
}
