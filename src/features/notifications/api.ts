import { z } from 'zod';

import { supabase } from '@/lib/supabase';

/** Types written by the database (notifications.type CHECK). Anything else renders generically. */
export const NOTIFICATION_TYPES = [
  'order_cancelled_by_canteen',
  'listing_changed',
  'canteen_deactivated',
  'order_expired',
  'pickup_confirmed',
  'pickup_reminder',
  'new_reservation',
  'order_cancelled_by_student',
  'bookmarked_menu_listed',
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

/** params is jsonb written by definer functions; still validated and length-capped before display. */
const paramsSchema = z
  .object({
    order_id: z.uuid().optional(),
    listing_id: z.uuid().optional(),
    title: z.string().max(120).optional(),
    canteen: z.string().max(120).optional(),
    quantity: z.number().int().min(0).max(10000).optional(),
    pickup_deadline: z.string().max(40).optional(),
    consume_by: z.string().max(40).optional(),
    price: z.number().int().min(0).optional(),
    // bookmarked_menu_listed
    menu_item_id: z.uuid().optional(),
    menu_name: z.string().max(120).optional(),
    canteen_id: z.uuid().optional(),
    canteen_name: z.string().max(120).optional(),
  })
  .catch({});
export type NotificationParams = z.infer<typeof paramsSchema>;

export type AppNotification = {
  id: string;
  type: NotificationType | null;
  params: NotificationParams;
  created_at: string;
  read_at: string | null;
};

export const NOTIFICATION_PAGE = 20;

export const notificationKeys = {
  all: ['notifications'] as const,
  unread: ['notifications', 'unread'] as const,
  list: ['notifications', 'list'] as const,
};

function isType(value: string): value is NotificationType {
  return (NOTIFICATION_TYPES as readonly string[]).includes(value);
}

export async function fetchNotifications(before: string | null): Promise<AppNotification[]> {
  const { data, error } = await supabase.rpc('list_notifications', {
    p_limit: NOTIFICATION_PAGE,
    p_before: before ?? undefined,
  });
  if (error) throw error;
  return data.map((row) => ({
    id: row.id,
    type: isType(row.type) ? row.type : null,
    params: paramsSchema.parse(row.params),
    created_at: row.created_at,
    // Generated RPC row types mark every column non-null; read_at is null until read.
    read_at: (row.read_at as string | null) ?? null,
  }));
}

export async function fetchUnreadCount(): Promise<number> {
  const { data, error } = await supabase.rpc('unread_notification_count');
  if (error) throw error;
  return data;
}

export async function markRead(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  const { error } = await supabase.rpc('mark_notifications_read', { p_ids: ids });
  if (error) throw error;
}

export async function markAllRead(): Promise<void> {
  const { error } = await supabase.rpc('mark_all_notifications_read');
  if (error) throw error;
}
