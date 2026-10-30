import { adminClient, anonClient, DEMO_PASSWORD, localStack, signedInClient } from './helpers';

// Calls the real Edge Function served by the local stack (`npx supabase start`,
// or `npx supabase functions serve`).
const CANTEEN_A_ITEMS = [
  'a1000000-0000-4000-8000-000000000001',
  'a1000000-0000-4000-8000-000000000002',
  'a1000000-0000-4000-8000-000000000003',
  'a1000000-0000-4000-8000-000000000004',
];

async function post(token: string | null, body: unknown = {}) {
  const { apiUrl, anonKey } = localStack();
  const headers: Record<string, string> = { 'Content-Type': 'application/json', apikey: anonKey };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${apiUrl}/functions/v1/predict-surplus`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });
  return {
    status: res.status,
    body: (await res.json().catch(() => null)) as Record<string, unknown> | null,
  };
}

async function tokenOf(email: string): Promise<string> {
  const client = await signedInClient(email, DEMO_PASSWORD);
  const { data } = await client.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error('no session');
  return token;
}

afterAll(async () => {
  await adminClient().from('predictions').delete().in('menu_item_id', CANTEEN_A_ITEMS);
});

describe('predict-surplus Edge Function (local stack)', () => {
  it('rejects calls without a valid user token', async () => {
    expect((await post(null)).status).toBe(401);
    expect((await post('not-a-real-token')).status).toBe(401);
  });

  it('rejects students and admins', async () => {
    expect(await post(await tokenOf('student1@demo.test'))).toEqual({
      status: 403,
      body: { error: 'NOT_ALLOWED' },
    });
    expect((await post(await tokenOf('admin@demo.test'))).status).toBe(403);
  });

  it('rejects an invalid body', async () => {
    const token = await tokenOf('kantin-a@canteen.test');
    expect((await post(token, { targetDate: 'besok' })).status).toBe(400);
    expect((await post(token, { menuItemIds: ['x'] })).status).toBe(400);
  });

  it('predicts tomorrow for the caller canteen only, stores it idempotently, and is reproducible', async () => {
    const token = await tokenOf('kantin-a@canteen.test');
    const first = await post(token);
    expect(first.status).toBe(200);
    const items = (first.body?.items ?? []) as {
      menuItemId: string;
      prediction: { sampleCount: number; inputsSimulated: boolean; modelVersion: string } | null;
    }[];
    expect(items.map((i) => i.menuItemId).sort()).toEqual([...CANTEEN_A_ITEMS].sort());
    // The seed has 28 days of simulated logs, so every item has 4 same-weekday samples.
    for (const item of items) {
      expect(item.prediction).toMatchObject({
        sampleCount: 4,
        inputsSimulated: true,
        modelVersion: 'baseline-v1',
      });
    }

    const second = await post(token);
    expect(second.body).toEqual(first.body);

    const { data: stored } = await adminClient()
      .from('predictions')
      .select('menu_item_id')
      .in('menu_item_id', CANTEEN_A_ITEMS)
      .eq('target_date', first.body?.targetDate as string);
    expect(stored).toHaveLength(CANTEEN_A_ITEMS.length);

    // Canteen B cannot read canteen A's predictions, and neither can students.
    const staffB = await signedInClient('kantin-b@canteen.test', DEMO_PASSWORD);
    const { data: seenByB } = await staffB
      .from('predictions')
      .select('id')
      .in('menu_item_id', CANTEEN_A_ITEMS);
    expect(seenByB).toEqual([]);
    const student = anonClient();
    await student.auth.signInWithPassword({ email: 'student1@demo.test', password: DEMO_PASSWORD });
    const { data: seenByStudent } = await student.from('predictions').select('id');
    expect(seenByStudent).toEqual([]);
  });
});
