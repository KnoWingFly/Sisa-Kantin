import { z } from 'zod';

import { jakartaDate, jakartaInstant } from '@/lib/format';

/** Mirrors create_listing in the database (which stays the authority). */
export const MIN_DEADLINE_MINUTES = 10;
export const MAX_DEADLINE_HOURS = 24;
export const TITLE_MAX = 120;
export const DESCRIPTION_MAX = 1000;

export type ListingFormErrorKey =
  | 'createListing.errors.menuItem'
  | 'createListing.errors.quantity'
  | 'createListing.errors.price'
  | 'createListing.errors.priceTooHigh'
  | 'createListing.errors.deadline'
  | 'createListing.errors.deadlineRange'
  | 'createListing.errors.deadlineAfterConsumeBy'
  | 'createListing.errors.cookedAt'
  | 'createListing.errors.textTooLong';

const intText = z
  .string()
  .trim()
  .regex(/^\d{1,8}$/)
  .transform(Number);

/** consumeBy: the "Habiskan sebelum" time; the pickup deadline may not pass it (DB rule too). */
export function listingFormSchema(normalPrice: number, nowMs: number, consumeBy?: Date | null) {
  return z
    .object({
      menuItemId: z.uuid({ message: 'createListing.errors.menuItem' }),
      quantity: intText.pipe(
        z.number().int().min(1).max(10000, { message: 'createListing.errors.quantity' }),
      ),
      discountPrice: intText.pipe(z.number().int().min(0)),
      deadline: z.date({ message: 'createListing.errors.deadline' }),
      title: z.string().trim().max(TITLE_MAX, { message: 'createListing.errors.textTooLong' }),
      description: z
        .string()
        .trim()
        .max(DESCRIPTION_MAX, { message: 'createListing.errors.textTooLong' }),
    })
    .superRefine((value, ctx) => {
      if (value.discountPrice >= normalPrice) {
        ctx.addIssue({
          code: 'custom',
          path: ['discountPrice'],
          message: 'createListing.errors.priceTooHigh',
        });
      }
      const ms = value.deadline.getTime();
      if (
        ms < nowMs + MIN_DEADLINE_MINUTES * 60_000 ||
        ms > nowMs + MAX_DEADLINE_HOURS * 3_600_000
      ) {
        ctx.addIssue({
          code: 'custom',
          path: ['deadline'],
          message: 'createListing.errors.deadlineRange',
        });
      } else if (consumeBy && ms > consumeBy.getTime()) {
        ctx.addIssue({
          code: 'custom',
          path: ['deadline'],
          message: 'createListing.errors.deadlineAfterConsumeBy',
        });
      }
    });
}

const FIELD_FALLBACK: Record<string, ListingFormErrorKey> = {
  menuItemId: 'createListing.errors.menuItem',
  quantity: 'createListing.errors.quantity',
  discountPrice: 'createListing.errors.price',
  deadline: 'createListing.errors.deadline',
  title: 'createListing.errors.textTooLong',
  description: 'createListing.errors.textTooLong',
};

const KNOWN = new Set<string>(
  Object.values(FIELD_FALLBACK).concat([
    'createListing.errors.priceTooHigh',
    'createListing.errors.deadlineRange',
    'createListing.errors.deadlineAfterConsumeBy',
  ]),
);

export function listingFormErrors(error: z.ZodError): Partial<Record<string, ListingFormErrorKey>> {
  const out: Partial<Record<string, ListingFormErrorKey>> = {};
  for (const issue of error.issues) {
    const field = String(issue.path[0] ?? '');
    if (field in out) continue;
    out[field] = KNOWN.has(issue.message)
      ? (issue.message as ListingFormErrorKey)
      : FIELD_FALLBACK[field];
  }
  return out;
}

/** "HH:MM" today in Jakarta; if that time already passed, the same time tomorrow. */
export function deadlineFromClock(text: string, nowMs: number): Date | null {
  const match = /^(\d{1,2})[.:](\d{2})$/.exec(text.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  // Jakarta is UTC+7 all year (no daylight saving).
  const today = jakartaInstant(jakartaDate(nowMs), hours, minutes);
  return today.getTime() > nowMs ? today : new Date(today.getTime() + 24 * 3_600_000);
}

/**
 * Typed discount price: digits only, and never the normal price or more. Returns null when the
 * keystroke would reach the normal price, so the field keeps its previous value.
 */
export function discountPriceInput(text: string, normalPrice: number): string | null {
  const digits = text.replace(/\D/g, '').slice(0, 8);
  if (digits !== '' && normalPrice > 0 && Number(digits) >= normalPrice) return null;
  return digits;
}

/** "HH:MM" cooking time: today in Jakarta, or yesterday when that time is still ahead. */
export function cookedFromClock(text: string, nowMs: number): Date | null {
  const match = /^(\d{1,2})[.:](\d{2})$/.exec(text.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  const today = jakartaInstant(jakartaDate(nowMs), hours, minutes);
  return today.getTime() <= nowMs + 5 * 60_000 ? today : new Date(today.getTime() - 24 * 3_600_000);
}

/** "Habiskan sebelum" = cooked at + the menu item's shelf life. */
export function consumeByFrom(cookedAt: Date, shelfLifeHours: number): Date {
  return new Date(cookedAt.getTime() + shelfLifeHours * 3_600_000);
}

/** Quick-pick deadlines, rounded up to the next 5 minutes. */
export function deadlineFromNow(minutes: number, nowMs: number): Date {
  const five = 5 * 60_000;
  return new Date(Math.ceil((nowMs + minutes * 60_000) / five) * five);
}
