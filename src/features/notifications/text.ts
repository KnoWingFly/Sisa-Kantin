import type { TFunction } from 'i18next';

import { formatRupiah, formatTime } from '@/lib/format';

import type { AppNotification } from './api';

/** Renders a notification from its type and params in the reader's current language. */
export function notificationText(
  t: TFunction,
  item: AppNotification,
  language: string,
): { title: string; body: string } {
  const p = item.params;
  const values = {
    title: p.title ?? t('notifications.unknownItem'),
    canteen: p.canteen ?? p.canteen_name ?? '',
    menu: p.menu_name ?? t('notifications.unknownMenu'),
    count: p.quantity ?? 1,
    time: p.pickup_deadline ? formatTime(p.pickup_deadline, language) : '',
    consume: p.consume_by ? formatTime(p.consume_by, language) : '',
    price: p.price !== undefined ? formatRupiah(p.price) : '',
  };
  if (!item.type) {
    return { title: t('notifications.generic.title'), body: t('notifications.generic.body') };
  }
  return {
    title: t(`notifications.types.${item.type}.title`, values),
    body: t(`notifications.types.${item.type}.body`, values),
  };
}
