import { adminClient, DEMO_PASSWORD, localStack, signedInClient } from './helpers';

// Calls the real Edge Function served by the local stack
const CANTEEN_A_ITEM_WITH_HISTORY = 'a1000000-0000-4000-8000-000000000001';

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

describe('predict-surplus model version selection (ml-v1 vs stat-v2 fallback)', () => {
  let createdMenuItemId: string | null = null;

  afterAll(async () => {
    const admin = adminClient();
    if (createdMenuItemId) {
      await admin.from('predictions').delete().eq('menu_item_id', createdMenuItemId);
      await admin.from('daily_logs').delete().eq('menu_item_id', createdMenuItemId);
      await admin.from('menu_items').delete().eq('id', createdMenuItemId);
    }
  });

  it('items with enough history return model_version ml-v1, items without return stat-v2', async () => {
    const admin = adminClient();

    // Create a new menu item for Kantin A with insufficient logs (< 4 same-weekday, < 7 total)
    const { data: newItem, error: createError } = await admin
      .from('menu_items')
      .insert({
        canteen_id: 'a0000000-0000-4000-8000-00000000000a',
        name: 'Item Sedikit Log',
        normal_price: 15000,
        category: 'Uji',
      })
      .select('id')
      .single();

    expect(createError).toBeNull();
    createdMenuItemId = newItem!.id;

    // Add only 2 logs for this new item (insufficient for ml-v1)
    await admin.from('daily_logs').insert([
      {
        menu_item_id: createdMenuItemId,
        log_date: '2026-10-20',
        produced: 20,
        sold: 15,
        is_simulated: true,
      },
      {
        menu_item_id: createdMenuItemId,
        log_date: '2026-10-21',
        produced: 20,
        sold: 18,
        is_simulated: true,
      },
    ]);

    const token = await tokenOf('kantin-a@canteen.test');
    const res = await post(token);
    expect(res.status).toBe(200);

    const items = (res.body?.items ?? []) as {
      menuItemId: string;
      prediction: {
        modelVersion: string;
        method: string;
        predictedLeftover: number;
      } | null;
    }[];

    const itemWithHistory = items.find((i) => i.menuItemId === CANTEEN_A_ITEM_WITH_HISTORY);
    const itemWithoutHistory = items.find((i) => i.menuItemId === createdMenuItemId);

    // Item with 28 days of history has enough data for ml-v1
    expect(itemWithHistory).toBeDefined();
    expect(itemWithHistory?.prediction?.modelVersion).toBe('ml-v1');
    expect(itemWithHistory?.prediction?.method).toBe('lightgbm');

    // Item with only 2 logs cannot build ml-v1 features, falls back to stat-v2
    expect(itemWithoutHistory).toBeDefined();
    expect(itemWithoutHistory?.prediction?.modelVersion).toBe('stat-v2');
  });
});
