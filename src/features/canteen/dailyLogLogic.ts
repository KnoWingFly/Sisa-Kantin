import { z } from 'zod';

/** One row as typed by staff: raw text from two numeric inputs. */
export type LogRowInput = { menuItemId: string; produced: string; sold: string };

export type LogRowErrorKey =
  'dailyLog.errors.notNumber' | 'dailyLog.errors.soldGtProduced' | 'dailyLog.errors.incomplete';

export type LogEntry = { menu_item_id: string; produced: number; sold: number };

const MAX_COUNT = 100000;

const countSchema = z
  .string()
  .trim()
  .regex(/^\d{1,6}$/)
  .transform(Number)
  .pipe(z.number().int().min(0).max(MAX_COUNT));

const rowSchema = z
  .object({ produced: countSchema, sold: countSchema })
  .refine((row) => row.sold <= row.produced, { message: 'dailyLog.errors.soldGtProduced' });

/** Leftover for display: null while the row is incomplete or invalid. */
export function leftoverOf(produced: string, sold: string): number | null {
  const parsed = rowSchema.safeParse({ produced, sold });
  return parsed.success ? parsed.data.produced - parsed.data.sold : null;
}

/** Error for one row; empty rows are fine (they are simply not saved). */
export function rowError(row: Pick<LogRowInput, 'produced' | 'sold'>): LogRowErrorKey | null {
  const produced = row.produced.trim();
  const sold = row.sold.trim();
  if (produced === '' && sold === '') return null;
  if (produced === '' || sold === '') return 'dailyLog.errors.incomplete';
  const parsed = rowSchema.safeParse({ produced, sold });
  if (parsed.success) return null;
  // A field-level problem (not a whole number) wins over the sold <= produced rule.
  const fieldIssue = parsed.error.issues.some((i) => i.path.length > 0);
  return fieldIssue ? 'dailyLog.errors.notNumber' : 'dailyLog.errors.soldGtProduced';
}

/**
 * Validates all rows and returns the batch to save (filled rows only), or the
 * per-row errors. Nothing is saved while any row is invalid.
 */
export function buildLogBatch(
  rows: LogRowInput[],
): { ok: true; entries: LogEntry[] } | { ok: false; errors: Record<string, LogRowErrorKey> } {
  const errors: Record<string, LogRowErrorKey> = {};
  const entries: LogEntry[] = [];
  for (const row of rows) {
    const error = rowError(row);
    if (error) {
      errors[row.menuItemId] = error;
      continue;
    }
    const parsed = rowSchema.safeParse({ produced: row.produced, sold: row.sold });
    if (parsed.success) {
      entries.push({ menu_item_id: row.menuItemId, ...parsed.data });
    }
  }
  return Object.keys(errors).length > 0 ? { ok: false, errors } : { ok: true, entries };
}

/** Keeps only digits so a numeric keyboard paste like "1.000" or " 12 " stays usable. */
export function digitsOnly(text: string): string {
  return text.replace(/\D/g, '').slice(0, 6);
}
