import type { TFunction } from 'i18next';

import type { CanteenOrder, OrderStatus } from './api';

/** An unpicked order whose deadline passed counts as expired even before the expiry job runs. */
export function effectiveStatus(order: CanteenOrder, nowMs: number): OrderStatus {
  return order.status === 'reserved' && new Date(order.listings.pickup_deadline).getTime() <= nowMs
    ? 'expired'
    : order.status;
}

export function isWaiting(order: CanteenOrder, nowMs: number): boolean {
  return effectiveStatus(order, nowMs) === 'reserved';
}

/** "baru saja" / "5 menit lagi" style text for how long ago an order came in. */
export function timeAgo(t: TFunction, iso: string, nowMs: number): string {
  const minutes = Math.max(0, Math.floor((nowMs - new Date(iso).getTime()) / 60_000));
  if (minutes < 1) return t('canteen.ago.now');
  if (minutes < 60) return t('canteen.ago.minutes', { count: minutes });
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return t('canteen.ago.hours', { count: hours });
  return t('canteen.ago.days', { count: Math.floor(hours / 24) });
}

export const STATUS_TONE = {
  reserved: 'primary',
  picked_up: 'success',
  expired: 'neutral',
  cancelled: 'danger',
} as const satisfies Record<OrderStatus, 'primary' | 'success' | 'neutral' | 'danger'>;
