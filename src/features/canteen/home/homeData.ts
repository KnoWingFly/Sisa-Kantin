import { jakartaDate } from '@/lib/format';

import type { CanteenOrder } from '../api';
import { effectiveStatus } from '../orderView';

const DAY_MS = 86_400_000;
/** Jakarta is UTC+7 all year (no daylight saving). */
const JAKARTA_OFFSET_MS = 7 * 3_600_000;

/** Midnight of the current Jakarta day as an epoch in ms. */
function dayStart(nowMs: number): number {
  const [year = 1970, month = 1, day = 1] = jakartaDate(nowMs).split('-').map(Number);
  return Date.UTC(year, month - 1, day) - JAKARTA_OFFSET_MS;
}

/** True when an ISO instant falls on the current Jakarta calendar day. */
export function inJakartaToday(iso: string, nowMs: number): boolean {
  const ms = new Date(iso).getTime();
  const start = dayStart(nowMs);
  return ms >= start && ms < start + DAY_MS;
}

export type CanteenQueues = {
  /** Orders the staff can still hand over, soonest deadline first. */
  waiting: CanteenOrder[];
  /** Orders that reached a final state today, most recent first. */
  doneToday: CanteenOrder[];
  /** Orders created today, newest first. */
  ordersToday: CanteenOrder[];
  waitingPortions: number;
};

function portions(orders: readonly CanteenOrder[]): number {
  return orders.reduce((total, order) => total + order.quantity, 0);
}

function deadlineMs(order: CanteenOrder): number {
  return new Date(order.listings.pickup_deadline).getTime();
}

function finishedMs(order: CanteenOrder, nowMs: number): number {
  if (order.status === 'picked_up') {
    return new Date(order.picked_up_at ?? order.created_at).getTime();
  }
  if (effectiveStatus(order, nowMs) === 'expired') return deadlineMs(order);
  return new Date(order.created_at).getTime();
}

/**
 * Splits the canteen's recent orders into the three groups the Beranda shows. "Today" always means
 * the Jakarta calendar day: a pickup counts today when it happened today, an expiry when its
 * deadline falls today, and a cancellation when the order came in today (orders carry no
 * cancelled_at).
 */
export function splitQueues(orders: readonly CanteenOrder[], nowMs: number): CanteenQueues {
  const waiting: CanteenOrder[] = [];
  const doneToday: CanteenOrder[] = [];
  const ordersToday: CanteenOrder[] = [];

  for (const order of orders) {
    const createdToday = inJakartaToday(order.created_at, nowMs);
    if (createdToday) ordersToday.push(order);

    const status = effectiveStatus(order, nowMs);
    if (status === 'reserved') {
      waiting.push(order);
      continue;
    }
    const finishedToday =
      status === 'picked_up'
        ? order.picked_up_at !== null && inJakartaToday(order.picked_up_at, nowMs)
        : status === 'expired'
          ? inJakartaToday(order.listings.pickup_deadline, nowMs)
          : createdToday;
    if (finishedToday) doneToday.push(order);
  }

  waiting.sort((a, b) => deadlineMs(a) - deadlineMs(b));
  doneToday.sort((a, b) => finishedMs(b, nowMs) - finishedMs(a, nowMs));
  ordersToday.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

  return {
    waiting,
    doneToday,
    ordersToday,
    waitingPortions: portions(waiting),
  };
}

/** Whole minutes until a deadline, rounded up and never below zero. */
export function minutesUntil(deadline: string, nowMs: number): number {
  return Math.max(0, Math.ceil((new Date(deadline).getTime() - nowMs) / 60_000));
}

/** Waiting orders within this many minutes are shown as urgent. */
export const URGENT_MINUTES = 30;
