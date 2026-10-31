import type { Href } from 'expo-router';

import type { AppNotification } from './api';

type Role = 'student' | 'canteen' | 'admin';

/** The inbox route of each role. */
export function inboxHref(role: Role): Href {
  if (role === 'canteen') return '/canteen/notifications';
  if (role === 'admin') return '/admin/notifications';
  return '/student/notifications';
}

/** Where tapping a notification goes: the order list for students, Beranda or Penawaran for canteens. */
export function targetHref(role: Role, item: AppNotification): Href | null {
  if (role === 'student') return '/student/orders';
  if (role === 'canteen') {
    if (item.type === 'new_reservation' || item.type === 'order_cancelled_by_student') {
      return '/canteen';
    }
    return '/canteen/offers';
  }
  return null;
}
