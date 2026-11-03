import { randomUUID } from 'node:crypto';

import { type LogSample } from '../../supabase/functions/_shared/prediction/baseline';
import { predictStatistical } from '../../supabase/functions/_shared/prediction/statistical';

import { adminClient, DEMO_PASSWORD, localStack, signedInClient } from './helpers';

// Regression test: PostgREST returns at most 1000 rows per request, so the function
// must page through logs. 15 items x 84 days = 1260 rows (+ seeded rows) > 1000.
const CANTEEN_B = 'b0000000-0000-4000-8000-00000000000b';
const ITEMS = 15;
const DAYS = 84;

const admin = adminClient();
const itemIds: string[] = [];

function jakartaToday(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function addDays(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y ?? 0, (m ?? 1) - 1, d ?? 1) + days * 86_400_000)
    .toISOString()
    .slice(0, 10);
}

const expectedByItem = new Map<string, ReturnType<typeof predictStatistical>>();

beforeAll(async () => {
  const today = jakartaToday();
  const target = addDays(today, 1);
  for (let i = 0; i < ITEMS; i += 1) {
    const id = randomUUID();
    itemIds.push(id);
    const { error } = await admin
      .from('menu_items')
      .insert({ id, canteen_id: CANTEEN_B, name: `Paging ${i}`, normal_price: 10000 });
    if (error) throw new Error(`menu insert: ${error.code}`);

    const logs: LogSample[] = [];
    for (let d = 1; d <= DAYS; d += 1) {
      const logDate = addDays(today, -d + 1); // today and the 83 days before it
      // Deterministic, varies by item and day; recent Thursdays differ from old ones.
      const produced = 20 + ((i * 7 + d * 3) % 11);
      const sold = produced - ((i + d) % 6);
      logs.push({ logDate, produced, sold, isSimulated: false });
    }
    const { error: logError } = await admin.from('daily_logs').insert(
      logs.map((l) => ({
        menu_item_id: id,
        log_date: l.logDate,
        produced: l.produced,
        sold: l.sold,
        is_simulated: false,
      })),
    );
    if (logError) throw new Error(`log insert: ${logError.code}`);
    expectedByItem.set(id, predictStatistical(logs, target));
  }
});

afterAll(async () => {
  if (itemIds.length) await admin.from('menu_items').delete().in('id', itemIds);
});

it('computes from every log even when there are more than 1000 rows', async () => {
  const staff = await signedInClient('kantin-b@canteen.test', DEMO_PASSWORD);
  const { data: session } = await staff.auth.getSession();
  const { apiUrl, anonKey } = localStack();
  const res = await fetch(`${apiUrl}/functions/v1/predict-surplus`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: anonKey,
      Authorization: `Bearer ${session.session?.access_token ?? ''}`,
    },
    body: '{}',
  });
  expect(res.status).toBe(200);
  const body = (await res.json()) as {
    items: { menuItemId: string; prediction: unknown }[];
  };
  for (const id of itemIds) {
    const got = body.items.find((it) => it.menuItemId === id)?.prediction;
    expect(got).toEqual(expectedByItem.get(id));
  }
});
