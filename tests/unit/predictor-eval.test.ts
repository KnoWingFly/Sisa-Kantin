import type { LogSample } from '../../supabase/functions/_shared/prediction/baseline';
import {
  baseline,
  clearlyBetter,
  walkForward,
  weightedWeekday,
} from '../../scripts/predictor-eval';

/** Daily logs from 2026-09-01 for `days` days; leftover from the callback. */
function logs(days: number, leftover: (dayIndex: number, weekday: number) => number): LogSample[] {
  return Array.from({ length: days }, (_, i) => {
    const date = new Date(Date.UTC(2026, 8, 1 + i));
    const left = leftover(i, date.getUTCDay());
    return {
      logDate: date.toISOString().slice(0, 10),
      produced: 30,
      sold: 30 - left,
      isSimulated: false,
    };
  });
}

describe('walk-forward evaluation', () => {
  it('never uses the held-out day itself (no peeking)', () => {
    // Leftover jumps to 20 only on the last day: no method can know that.
    const item = { itemId: 'a', logs: logs(29, (i) => (i === 28 ? 20 : 2)) };
    const result = walkForward([item], { baseline, weightedWeekday }, 1);
    expect(result.methods.baseline).toEqual({ mae: 18, n: 1 });
    expect(result.methods.weightedWeekday).toEqual({ mae: 18, n: 1 });
  });

  it('rewards the weighted method when the weekday pattern drifts upwards', () => {
    // Fridays grow by 2 every week; the weighted average follows the trend faster.
    const item = {
      itemId: 'a',
      logs: logs(56, (i, wd) => (wd === 5 ? 2 + 2 * Math.floor(i / 7) : 1)),
    };
    const result = walkForward([item], { baseline, weightedWeekday }, 14);
    const base = result.methods.baseline?.mae ?? 0;
    const cand = result.methods.weightedWeekday?.mae ?? 0;
    expect(cand).toBeLessThan(base);
    expect(clearlyBetter(result, 'weightedWeekday')).toBe(true);
  });

  it('keeps the baseline when the gain is small or mixed', () => {
    const result = {
      methods: { baseline: { mae: 1.675, n: 98 }, weightedWeekday: { mae: 1.619, n: 98 } },
      itemWins: { baseline: 3, weightedWeekday: 4 },
      heldOutDates: [],
    };
    expect(clearlyBetter(result, 'weightedWeekday')).toBe(false);
  });
});
