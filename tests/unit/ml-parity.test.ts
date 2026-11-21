/**
 * ml-parity.test.ts
 *
 * Verifies that the TypeScript implementations of buildFeatures (ml-features.ts)
 * and predictLgbm (lgbm.ts) produce exactly the same results as the Python
 * booster for every case in tests/fixtures/ml-v1-parity.json.
 *
 * Rules:
 *  - buildFeatures must equal the expected features array within 1e-9
 *    (or return null when expected is null).
 *  - predictLgbm must equal the Python booster output within 1e-6.
 *  - predictLgbmRange low/high must match the Python quantile boosters
 *    (after the same post-processing) within 1e-6.
 */

import fixturesData from '../fixtures/ml-v1-parity.json';
import { loadModel, predictLgbm, predictLgbmRange } from '../../supabase/functions/_shared/lgbm';
import { buildFeatures } from '../../supabase/functions/_shared/ml-features';
import { MODEL } from '../../supabase/functions/_shared/ml-v1.model';

// Loaded once for all tests
const model = loadModel(MODEL);

type FixtureCase = {
  logs: { log_date: string; produced: number; sold: number }[];
  target_date: string;
  features: number[] | null;
  prediction: number | null;
  low: number | null;
  high: number | null;
};

const fixtures: FixtureCase[] = fixturesData as FixtureCase[];

describe('ml-v1 parity (TypeScript vs Python)', () => {
  it('fixture file has at least 40 cases', () => {
    expect(fixtures.length).toBeGreaterThanOrEqual(40);
  });

  it('fixture file has at least 5 null-feature cases', () => {
    const nullCount = fixtures.filter((c) => c.features === null).length;
    expect(nullCount).toBeGreaterThanOrEqual(5);
  });

  it('model loads and validates against Zod schema', () => {
    expect(model.version).toBe('ml-v1');
    expect(model.features).toHaveLength(8);
    expect(model.meta.simulated).toBe(true);
    expect(model.quantile.lowTrees.length).toBeGreaterThan(0);
    expect(model.quantile.highTrees.length).toBeGreaterThan(0);
    expect(model.meta.quantileAlphas).toEqual({ low: 0.1, high: 0.9 });
  });

  it('fixture file carries low and high for valid cases and null for null cases', () => {
    for (const c of fixtures) {
      if (c.features === null) {
        expect(c.low).toBeNull();
        expect(c.high).toBeNull();
      } else {
        expect(typeof c.low).toBe('number');
        expect(typeof c.high).toBe('number');
      }
    }
  });

  it.each(fixtures.map((c, i) => [i, c] as [number, FixtureCase]))(
    'case %i — buildFeatures and prediction match Python',
    (_i, fixture) => {
      const got = buildFeatures(fixture.logs, fixture.target_date);

      if (fixture.features === null) {
        expect(got).toBeNull();
      } else {
        expect(got).not.toBeNull();
        expect(got).toHaveLength(fixture.features.length);
        for (let j = 0; j < fixture.features.length; j++) {
          expect(got![j]).toBeCloseTo(fixture.features[j]!, 9);
        }
        // Prediction must match within 1e-6
        const pred = predictLgbm(model, got!);
        expect(pred).toBeCloseTo(fixture.prediction!, 6);
        // Quantile range must match within 1e-6 and contain the point forecast
        const range = predictLgbmRange(model, got!);
        expect(range.low).toBeCloseTo(fixture.low!, 6);
        expect(range.high).toBeCloseTo(fixture.high!, 6);
        expect(range.low).toBeLessThanOrEqual(pred);
        expect(range.high).toBeGreaterThanOrEqual(pred);
        expect(range.low).toBeGreaterThanOrEqual(0);
      }
    },
  );
});
