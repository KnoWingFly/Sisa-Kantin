import type { CampusRow } from '../api';

/** Why a canteen appears in the action queue. */
export type Reason = 'reasonInactive' | 'reasonNeverSignedIn' | 'reasonNoActivity';

export type AttentionItem = { row: CampusRow; reason: Reason };

export const ATTENTION_IDLE_DAYS = 7;
const MS_PER_DAY = 86_400_000;

/**
 * One reason per canteen: the account never signed in (blocked before it can offer), no activity
 * for seven days, or the canteen is inactive. Only real columns decide this: `is_active`,
 * `last_sign_in_at`, `last_activity_at`.
 */
export function attentionReason(row: CampusRow, nowMs: number): Reason | null {
  if (!row.is_active) return 'reasonInactive';
  if (row.has_account && row.last_sign_in_at === null) return 'reasonNeverSignedIn';
  const last = row.last_activity_at ? new Date(row.last_activity_at).getTime() : null;
  if (last === null || nowMs - last > ATTENTION_IDLE_DAYS * MS_PER_DAY) return 'reasonNoActivity';
  return null;
}

/** Never signed in blocks the canteen outright; going quiet is a nudge; inactive is a decision. */
const PRIORITY: Record<Reason, number> = {
  reasonNeverSignedIn: 0,
  reasonNoActivity: 1,
  reasonInactive: 2,
};

/** Most urgent first, then alphabetical so the order is stable between refetches. */
export function sortAttention(items: AttentionItem[]): AttentionItem[] {
  return [...items].sort(
    (a, b) =>
      PRIORITY[a.reason] - PRIORITY[b.reason] ||
      a.row.canteen_name.localeCompare(b.row.canteen_name),
  );
}
