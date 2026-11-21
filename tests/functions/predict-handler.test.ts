import {
  addDays,
  handlePredictRequest,
  MAX_BODY_BYTES,
  type Caller,
  type LogRow,
  type PredictDeps,
} from '../../supabase/functions/_shared/prediction/handler';
import { buildFeatures } from '../../supabase/functions/_shared/ml-features';
import { loadModel, predictLgbm, predictLgbmRange } from '../../supabase/functions/_shared/lgbm';
import { MODEL } from '../../supabase/functions/_shared/ml-v1.model';

const CORS = { 'Access-Control-Allow-Origin': '*' };
const TODAY = '2026-10-28'; // Wednesday in Jakarta
const ITEM = { id: 'item-1', name: 'Nasi', normal_price: 18000 };
const EMPTY_ITEM = { id: 'item-2', name: 'Baru', normal_price: 15000 };

const canteen: Caller = { userId: 'u1', role: 'canteen', canteenId: 'c1' };

function thursdayLogs(): LogRow[] {
  return ['2026-10-08', '2026-10-15', '2026-10-22'].map((log_date) => ({
    menu_item_id: ITEM.id,
    log_date,
    produced: 30,
    sold: 24,
    is_simulated: false,
  }));
}

function deps(overrides: Partial<PredictDeps> = {}): PredictDeps & {
  savePredictions: jest.Mock;
  loadLogs: jest.Mock;
} {
  return {
    corsHeaders: CORS,
    todayJakarta: () => TODAY,
    getCaller: jest.fn().mockResolvedValue(canteen),
    loadMenuItems: jest.fn().mockResolvedValue([ITEM, EMPTY_ITEM]),
    loadLogs: jest.fn().mockResolvedValue(thursdayLogs()),
    savePredictions: jest.fn().mockResolvedValue(undefined),
    ...overrides,
  } as PredictDeps & { savePredictions: jest.Mock; loadLogs: jest.Mock };
}

function request(
  body: unknown = {},
  init: { auth?: string | null; method?: string } = {},
): Request {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const auth = init.auth === undefined ? 'Bearer token' : init.auth;
  if (auth) headers.Authorization = auth;
  return new Request('http://localhost/functions/v1/predict-surplus', {
    method: init.method ?? 'POST',
    headers,
    body: init.method === 'OPTIONS' || init.method === 'GET' ? undefined : JSON.stringify(body),
  });
}

async function call(req: Request, d: PredictDeps) {
  const res = await handlePredictRequest(req, d);
  return { status: res.status, body: await res.json().catch(() => null), headers: res.headers };
}

describe('predict-surplus handler: auth and roles', () => {
  it('answers CORS preflight without touching data', async () => {
    const d = deps();
    const res = await handlePredictRequest(request({}, { method: 'OPTIONS', auth: null }), d);
    expect(res.status).toBe(200);
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe('*');
    expect(d.getCaller).not.toHaveBeenCalled();
  });

  it('rejects requests without a bearer token', async () => {
    const d = deps();
    expect(await call(request({}, { auth: null }), d)).toMatchObject({
      status: 401,
      body: { error: 'UNAUTHENTICATED' },
    });
    expect(d.getCaller).not.toHaveBeenCalled();
  });

  it('rejects an invalid token', async () => {
    const d = deps({ getCaller: jest.fn().mockResolvedValue(null) });
    expect((await call(request(), d)).status).toBe(401);
    expect(d.savePredictions).not.toHaveBeenCalled();
  });

  it.each([
    ['student', { userId: 'u2', role: 'student', canteenId: null }],
    ['admin', { userId: 'u3', role: 'admin', canteenId: null }],
    ['canteen without a canteen', { userId: 'u4', role: 'canteen', canteenId: null }],
  ])('rejects a %s with NOT_ALLOWED', async (_label, caller) => {
    const d = deps({ getCaller: jest.fn().mockResolvedValue(caller) });
    expect(await call(request(), d)).toMatchObject({ status: 403, body: { error: 'NOT_ALLOWED' } });
    expect(d.loadLogs).not.toHaveBeenCalled();
    expect(d.savePredictions).not.toHaveBeenCalled();
  });

  it('only accepts POST', async () => {
    expect((await call(request({}, { method: 'GET' }), deps())).status).toBe(405);
  });
});

describe('predict-surplus handler: input validation', () => {
  it.each([
    [{ targetDate: 'tomorrow' }],
    [{ targetDate: 20261029 }],
    [{ targetDate: '2026-10-29', extra: true }],
    [[]],
  ])('rejects body %j', async (body) => {
    expect(await call(request(body), deps())).toMatchObject({
      status: 400,
      body: { error: 'INVALID_INPUT' },
    });
  });

  it('rejects malformed JSON', async () => {
    const req = new Request('http://localhost/x', {
      method: 'POST',
      headers: { Authorization: 'Bearer t', 'Content-Type': 'application/json' },
      body: '{not json',
    });
    expect((await call(req, deps())).status).toBe(400);
  });

  it('requires a JSON content type', async () => {
    const req = new Request('http://localhost/x', {
      method: 'POST',
      headers: { Authorization: 'Bearer t', 'Content-Type': 'text/plain' },
      body: '{}',
    });
    expect((await call(req, deps())).status).toBe(415);
  });

  it('rejects a non-numeric content-length', async () => {
    const req = new Request('http://localhost/x', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer t',
        'Content-Type': 'application/json',
        'Content-Length': 'lots',
      },
      body: '{}',
    });
    expect((await call(req, deps())).status).toBe(400);
  });

  it('stops reading a chunked body as soon as it passes the limit', async () => {
    let pulled = 0;
    const chunk = new Uint8Array(1024).fill(0x20);
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        pulled += 1;
        if (pulled > 10_000)
          controller.close(); // ~10 MB if read to the end
        else controller.enqueue(chunk);
      },
    });
    const req = new Request('http://localhost/x', {
      method: 'POST',
      headers: { Authorization: 'Bearer t', 'Content-Type': 'application/json' },
      body: stream,
      // Node's fetch requires this for streaming request bodies.
      ...({ duplex: 'half' } as object),
    });
    const d = deps();
    expect((await call(req, d)).status).toBe(413);
    expect(pulled).toBeLessThan(10);
    expect(d.getCaller).not.toHaveBeenCalled();
  });

  it('rejects impossible calendar dates with 400, not 500', async () => {
    expect(await call(request({ targetDate: '2026-10-35' }), deps())).toMatchObject({
      status: 400,
      body: { error: 'INVALID_INPUT' },
    });
  });

  it('rejects oversized bodies', async () => {
    const req = request({ targetDate: '2026-10-29', pad: 'x'.repeat(MAX_BODY_BYTES) });
    expect((await call(req, deps())).status).toBe(413);
  });

  it.each([TODAY, addDays(TODAY, -1), addDays(TODAY, 8)])(
    'rejects target date %s (must be 1-7 days ahead)',
    async (targetDate) => {
      expect((await call(request({ targetDate }), deps())).status).toBe(400);
    },
  );
});

describe('predict-surplus handler: results', () => {
  it('defaults to tomorrow in Jakarta and loads 12 weeks of history before it', async () => {
    const d = deps();
    const { status, body } = await call(request(), d);
    expect(status).toBe(200);
    expect(body.targetDate).toBe('2026-10-29');
    expect(d.loadLogs).toHaveBeenCalledWith(['item-1', 'item-2'], '2026-08-06', '2026-10-29');
  });

  it('returns null for items without data and saves only real predictions', async () => {
    const d = deps();
    const { body } = await call(request(), d);
    expect(body.items).toEqual([
      {
        menuItemId: 'item-1',
        name: 'Nasi',
        normalPrice: 18000,
        prediction: {
          predictedLeftover: 6,
          suggestedProduction: 24,
          suggestedDiscountPercent: 30,
          sampleCount: 3,
          usedFallback: false,
          inputsSimulated: false,
          modelVersion: 'stat-v2',
          // 3 same-weekday samples: too few to backtest, so the mean of the last 4 is used.
          method: 'mean_last4',
          backtestMae: null,
          // stat-v2 has no quantile range.
          predictedLow: null,
          predictedHigh: null,
        },
      },
      { menuItemId: 'item-2', name: 'Baru', normalPrice: 15000, prediction: null },
    ]);
    expect(d.savePredictions).toHaveBeenCalledWith([
      {
        menu_item_id: 'item-1',
        target_date: '2026-10-29',
        predicted_leftover: 6,
        suggested_production: 24,
        suggested_discount_percent: 30,
        sample_count: 3,
        inputs_simulated: false,
        model_version: 'stat-v2',
        method: 'mean_last4',
        backtest_mae: null,
        predicted_low: null,
        predicted_high: null,
      },
    ]);
  });

  it('gives the same answer every time (reproducible)', async () => {
    const a = await call(request(), deps());
    const b = await call(request(), deps());
    expect(a.body).toEqual(b.body);
  });

  it('does not save anything when there is no history at all', async () => {
    const d = deps({ loadLogs: jest.fn().mockResolvedValue([]) });
    const { body } = await call(request(), d);
    expect(body.items.every((i: { prediction: unknown }) => i.prediction === null)).toBe(true);
    expect(d.savePredictions).not.toHaveBeenCalled();
  });

  it('hides internal errors behind a stable code', async () => {
    const d = deps({
      loadLogs: jest.fn().mockRejectedValue(new Error('relation "secret" does not exist')),
    });
    const { status, body } = await call(request(), d);
    expect(status).toBe(500);
    expect(body).toEqual({ error: 'UNKNOWN' });
  });
});

describe('predict-surplus handler: ml-v1 selection and fallback', () => {
  // Four prior Thursdays plus three other days: enough for ml-v1 (>= 4 same
  // weekday and >= 7 total), mirroring what buildFeatures requires.
  function mlLogs(): LogRow[] {
    return [
      { log_date: '2026-10-01', produced: 30, sold: 25 },
      { log_date: '2026-10-08', produced: 31, sold: 26 },
      { log_date: '2026-10-15', produced: 29, sold: 24 },
      { log_date: '2026-10-22', produced: 30, sold: 26 },
      { log_date: '2026-10-24', produced: 28, sold: 23 },
      { log_date: '2026-10-25', produced: 27, sold: 21 },
      { log_date: '2026-10-26', produced: 30, sold: 24 },
    ].map((row) => ({
      menu_item_id: ITEM.id,
      log_date: row.log_date,
      produced: row.produced,
      sold: row.sold,
      is_simulated: true,
    }));
  }

  it('uses ml-v1 when the features are valid and records the global MAE', async () => {
    const d = deps({ loadLogs: jest.fn().mockResolvedValue(mlLogs()) });
    const { status, body } = await call(request(), d);
    expect(status).toBe(200);

    const prediction = body.items[0].prediction;
    expect(prediction).toMatchObject({
      modelVersion: 'ml-v1',
      method: 'lightgbm',
      sampleCount: mlLogs().length,
      inputsSimulated: true,
      usedFallback: false,
      backtestMae: MODEL.meta.validationMae,
    });
    // The prediction is the TypeScript booster output, rounded to 2 decimals.
    const features = buildFeatures(
      mlLogs().map((l) => ({ log_date: l.log_date, produced: l.produced, sold: l.sold })),
      '2026-10-29',
    );
    expect(features).not.toBeNull();
    expect(prediction.predictedLeftover).toBe(
      Math.round(predictLgbm(loadModel(MODEL), features!) * 100) / 100,
    );

    // The quantile range comes from the two extra boosters and brackets the point.
    const expectedRange = predictLgbmRange(loadModel(MODEL), features!);
    expect(prediction.predictedLow).toBe(Math.round(expectedRange.low * 100) / 100);
    expect(prediction.predictedHigh).toBe(Math.round(expectedRange.high * 100) / 100);
    expect(prediction.predictedLow).toBeLessThanOrEqual(prediction.predictedLeftover);
    expect(prediction.predictedHigh).toBeGreaterThanOrEqual(prediction.predictedLeftover);

    expect(d.savePredictions).toHaveBeenCalledWith([
      expect.objectContaining({
        menu_item_id: ITEM.id,
        model_version: 'ml-v1',
        method: 'lightgbm',
        inputs_simulated: true,
        backtest_mae: MODEL.meta.validationMae,
        predicted_low: Math.round(expectedRange.low * 100) / 100,
        predicted_high: Math.round(expectedRange.high * 100) / 100,
      }),
    ]);
  });

  it('falls back to stat-v2 when there is not enough same-weekday history', async () => {
    const d = deps({ loadLogs: jest.fn().mockResolvedValue(thursdayLogs()) });
    const { body } = await call(request(), d);
    const prediction = body.items[0].prediction;
    expect(prediction.modelVersion).toBe('stat-v2');
    expect(prediction.method).not.toBe('lightgbm');
    // stat-v2 gets no quantile range, and nothing is invented.
    expect(prediction.predictedLow).toBeNull();
    expect(prediction.predictedHigh).toBeNull();
    expect(d.savePredictions).toHaveBeenCalledWith([
      expect.objectContaining({ predicted_low: null, predicted_high: null }),
    ]);
  });
});
