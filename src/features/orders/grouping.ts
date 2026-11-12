import { jakartaDate } from '@/lib/format';

import type { MyOrder, OrderStatus } from './api';

export type HistoryStatus = Exclude<OrderStatus, 'reserved'>;
export type HistoryFilter = 'all' | HistoryStatus;

const DAY_MS = 86_400_000;

/** Orders still waiting for pickup, nearest deadline first (the ticket a student needs is on top). */
export function sortActive(orders: MyOrder[]): MyOrder[] {
  return [...orders].sort((a, b) => a.pickup_deadline.localeCompare(b.pickup_deadline));
}

/** When the order entered history: the pickup time, else when it was reserved. */
export function historyTime(order: MyOrder): string {
  return order.picked_up_at ?? order.created_at;
}

/** Finished orders, newest first. */
export function sortHistory(orders: MyOrder[]): MyOrder[] {
  return [...orders].sort((a, b) => historyTime(b).localeCompare(historyTime(a)));
}

export type HistoryGroup = { date: string; orders: MyOrder[] };

/** Groups history by Jakarta calendar day, newest day first, newest order first inside a day. */
export function groupHistoryByDay(orders: MyOrder[]): HistoryGroup[] {
  const groups = new Map<string, MyOrder[]>();
  for (const order of sortHistory(orders)) {
    const date = jakartaDate(new Date(historyTime(order)).getTime());
    const bucket = groups.get(date);
    if (bucket) bucket.push(order);
    else groups.set(date, [order]);
  }
  return [...groups.entries()].map(([date, dayOrders]) => ({ date, orders: dayOrders }));
}

/** Which heading a Jakarta calendar day ("YYYY-MM-DD") gets. */
export function dayBucket(date: string, nowMs: number): 'today' | 'yesterday' | 'date' {
  if (date === jakartaDate(nowMs)) return 'today';
  if (date === jakartaDate(nowMs - DAY_MS)) return 'yesterday';
  return 'date';
}

/** Number of orders behind every filter, so a chip can never show a wrong count. */
export function historyCounts(orders: MyOrder[]): Record<HistoryFilter, number> {
  const counts: Record<HistoryFilter, number> = {
    all: orders.length,
    picked_up: 0,
    cancelled: 0,
    expired: 0,
  };
  for (const order of orders) {
    if (order.status !== 'reserved') counts[order.status] += 1;
  }
  return counts;
}

export function filterHistory(orders: MyOrder[], filter: HistoryFilter): MyOrder[] {
  return filter === 'all' ? orders : orders.filter((order) => order.status === filter);
}

export type HistorySummary = { portions: number; saved: number };

/** Real impact of the history, counted like Dampak: picked-up orders only. */
export function historySummary(orders: MyOrder[]): HistorySummary {
  let portions = 0;
  let saved = 0;
  for (const order of orders) {
    if (order.status !== 'picked_up') continue;
    portions += order.quantity;
    saved += (order.unit_normal_price - order.unit_discount_price) * order.quantity;
  }
  return { portions, saved };
}

/** Milliseconds until the nearest pickup deadline still ahead of `nowMs`, or null. */
export function nextDeadlineMs(active: MyOrder[], nowMs: number): number | null {
  let next: number | null = null;
  for (const order of active) {
    const ms = new Date(order.pickup_deadline).getTime();
    if (ms > nowMs && (next === null || ms < next)) next = ms;
  }
  return next;
}
