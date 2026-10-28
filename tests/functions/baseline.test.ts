import {
  BASELINE_MODEL_VERSION,
  discountForRatio,
  predictBaseline,
  weekdayOf,
  type LogSample,
} from '../../supabase/functions/_shared/prediction/baseline';

// Target: Thursday 2026-10-29. Previous Thursdays: 22, 15, 8, 1 Oct and 24 Sep.
const TARGET = '2026-10-29';
const log = (logDate: string, produced: number, sold: number, isSimulated = false): LogSample => ({
  logDate,
  produced,
  sold,
  isSimulated,
});

describe('weekdayOf', () => {
  it('reads the weekday of a calendar date without time zones', () => {
    expect(weekdayOf('2026-10-29')).toBe(4); // Thursday
    expect(weekdayOf('2026-11-01')).toBe(0); // Sunday
  });

  it('rejects malformed dates', () => {
    expect(() => weekdayOf('29/10/2026')).toThrow();
  });
});

describe('predictBaseline', () => {
  it('returns null when there is no history (never invents numbers)', () => {
    expect(predictBaseline([], TARGET)).toBeNull();
  });

  it('ignores logs on or after the target date', () => {
    expect(
      predictBaseline([log('2026-10-29', 30, 10), log('2026-11-05', 30, 10)], TARGET),
    ).toBeNull();
  });

  it('uses the last 4 same-weekday samples', () => {
    const logs = [
      log('2026-09-24', 40, 0), // 5th Thursday back: outside the window
      log('2026-10-01', 30, 28), // leftover 2
      log('2026-10-08', 30, 26), // 4
      log('2026-10-15', 30, 24), // 6
      log('2026-10-22', 30, 22), // 8
      log('2026-10-28', 99, 0), // Wednesday: not used
    ];
    expect(predictBaseline(logs, TARGET)).toEqual({
      predictedLeftover: 5, // (2+4+6+8)/4
      suggestedProduction: 25, // ceil((28+26+24+22)/4) = ceil(25)
      suggestedDiscountPercent: 30, // r = 20 / 120 = 16.7%
      sampleCount: 4,
      usedFallback: false,
      inputsSimulated: false,
      modelVersion: BASELINE_MODEL_VERSION,
    });
  });

  it('falls back to the mean of all logs with fewer than 3 same-weekday samples', () => {
    const logs = [
      log('2026-10-22', 20, 10), // Thursday, leftover 10
      log('2026-10-15', 20, 18), // Thursday, leftover 2
      log('2026-10-27', 20, 20), // Tuesday, leftover 0
      log('2026-10-26', 20, 14), // Monday, leftover 6
    ];
    const p = predictBaseline(logs, TARGET);
    expect(p?.usedFallback).toBe(true);
    expect(p?.sampleCount).toBe(4);
    expect(p?.predictedLeftover).toBe(4.5); // (10+2+0+6)/4
    expect(p?.suggestedProduction).toBe(16); // ceil(62/4 = 15.5)
  });

  it('uses exactly 3 same-weekday samples without falling back, ignoring other weekdays', () => {
    const logs = [
      log('2026-10-08', 20, 18), // Thursday, leftover 2
      log('2026-10-15', 20, 16), // Thursday, leftover 4
      log('2026-10-22', 20, 14), // Thursday, leftover 6
      log('2026-10-26', 50, 0), // Monday: must not be used
      log('2026-10-27', 50, 0), // Tuesday: must not be used
    ];
    expect(predictBaseline(logs, TARGET)).toMatchObject({
      predictedLeftover: 4,
      suggestedProduction: 16,
      sampleCount: 3,
      usedFallback: false,
    });
  });

  it('does not trim outliers (the spec asks for a plain mean)', () => {
    const logs = [
      log('2026-10-01', 30, 30),
      log('2026-10-08', 30, 30),
      log('2026-10-15', 30, 30),
      log('2026-10-22', 100, 0), // one bad day
    ];
    const p = predictBaseline(logs, TARGET);
    expect(p?.predictedLeftover).toBe(25); // (0+0+0+100)/4
    expect(p?.suggestedDiscountPercent).toBe(50); // r = 100 / 190 = 52.6%
  });

  it('handles zero production without dividing by zero', () => {
    const logs = [log('2026-10-08', 0, 0), log('2026-10-15', 0, 0), log('2026-10-22', 0, 0)];
    expect(predictBaseline(logs, TARGET)).toMatchObject({
      predictedLeftover: 0,
      suggestedProduction: 0,
      suggestedDiscountPercent: 20,
      sampleCount: 3,
    });
  });

  it('rounds the predicted leftover to 2 decimals and production up to a whole portion', () => {
    const logs = [log('2026-10-08', 10, 9), log('2026-10-15', 10, 10), log('2026-10-22', 10, 10)];
    const p = predictBaseline(logs, TARGET);
    expect(p?.predictedLeftover).toBe(0.33); // 1/3
    expect(p?.suggestedProduction).toBe(10); // ceil(29/3 = 9.67)
  });

  it('reports when simulated data was used', () => {
    const logs = [
      log('2026-10-08', 10, 9, true),
      log('2026-10-15', 10, 9),
      log('2026-10-22', 10, 9),
    ];
    expect(predictBaseline(logs, TARGET)?.inputsSimulated).toBe(true);
  });

  it('is deterministic regardless of input order', () => {
    const logs = [
      log('2026-10-22', 30, 22),
      log('2026-10-01', 30, 28),
      log('2026-10-15', 30, 24),
      log('2026-10-08', 30, 26),
      log('2026-09-24', 40, 0),
    ];
    const reversed = [...logs].reverse();
    expect(predictBaseline(logs, TARGET)).toEqual(predictBaseline(reversed, TARGET));
  });
});

describe('discount tiers', () => {
  it.each([
    [0, 20],
    [0.0999, 20],
    [0.1, 30], // exactly 10% -> 30
    [0.2499, 30],
    [0.25, 40], // exactly 25% -> 40
    [0.4, 40], // exactly 40% -> 40
    [0.4001, 50],
    [1, 50],
    [Number.NaN, 20],
  ])('ratio %f -> %i%%', (ratio, tier) => {
    expect(discountForRatio(ratio)).toBe(tier);
  });

  it('applies the tier at exact boundaries end to end', () => {
    // mean produced 20; leftovers chosen so r is exactly 10%, 25%, 40%.
    const at = (leftover: number) =>
      predictBaseline(
        [
          log('2026-10-08', 20, 20 - leftover),
          log('2026-10-15', 20, 20 - leftover),
          log('2026-10-22', 20, 20 - leftover),
        ],
        TARGET,
      )?.suggestedDiscountPercent;
    expect(at(2)).toBe(30);
    expect(at(5)).toBe(40);
    expect(at(8)).toBe(40);
    expect(at(9)).toBe(50);
  });
});
