import type { Href } from 'expo-router';

import { fetchListing } from '@/features/listings/api';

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

/**
 * Like targetHref, but a bookmarked-menu notification opens its penawaran while it is still open
 * (active, before the deadline, portions left) and otherwise that canteen's detail.
 */
export async function resolveTargetHref(role: Role, item: AppNotification): Promise<Href | null> {
  if (role !== 'student' || item.type !== 'bookmarked_menu_listed') return targetHref(role, item);
  const { listing_id: listingId, canteen_id: canteenId } = item.params;
  if (listingId) {
    const listing = await fetchListing(listingId).catch(() => null);
    if (
      listing &&
      listing.status === 'active' &&
      listing.quantity_available > 0 &&
      new Date(listing.pickup_deadline).getTime() > Date.now()
    ) {
      return { pathname: '/student/listing/[id]', params: { id: listingId } };
    }
  }
  return canteenId ? { pathname: '/student/canteen/[id]', params: { id: canteenId } } : '/student';
}
