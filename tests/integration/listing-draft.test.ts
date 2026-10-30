import { randomUUID } from 'node:crypto';

import { adminClient, DEMO_PASSWORD, localStack, signedInClient } from './helpers';

// Calls the real generate-listing-draft function on the local stack. Locally no
// OPENROUTER_API_KEY is configured, so the AI step must fail gracefully, and the
// manual listing flow must still work with the same photo.
const CANTEEN_A = 'a0000000-0000-4000-8000-00000000000a';
const CANTEEN_B = 'b0000000-0000-4000-8000-00000000000b';
const ITEM_A = 'a1000000-0000-4000-8000-000000000004';
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46, 0xff, 0xd9]);

const admin = adminClient();
const uploaded: string[] = [];
const listings: string[] = [];

async function tokenOf(email: string): Promise<string> {
  const client = await signedInClient(email, DEMO_PASSWORD);
  const { data } = await client.auth.getSession();
  return data.session?.access_token ?? '';
}

async function post(token: string | null, body: unknown) {
  const { apiUrl, anonKey } = localStack();
  const headers: Record<string, string> = { 'Content-Type': 'application/json', apikey: anonKey };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${apiUrl}/functions/v1/generate-listing-draft`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });
  return { status: res.status, body: (await res.json().catch(() => null)) as unknown };
}

afterAll(async () => {
  if (listings.length) await admin.from('listings').delete().in('id', listings);
  if (uploaded.length) await admin.storage.from('listing-photos').remove(uploaded);
});

describe('generate-listing-draft (local stack)', () => {
  it('rejects anonymous callers, students and photos from another canteen', async () => {
    const path = `${CANTEEN_A}/menu/${randomUUID()}.jpg`;
    expect((await post(null, { photoPath: path })).status).toBe(401);
    expect(await post(await tokenOf('student1@demo.test'), { photoPath: path })).toEqual({
      status: 403,
      body: { error: 'NOT_ALLOWED' },
    });
    const staffB = await tokenOf('kantin-b@canteen.test');
    expect(await post(staffB, { photoPath: path })).toEqual({
      status: 403,
      body: { error: 'NOT_ALLOWED' },
    });
    expect((await post(staffB, { photoPath: `${CANTEEN_B}/../x.jpg` })).status).toBe(400);
  });

  it('reports a missing photo', async () => {
    const res = await post(await tokenOf('kantin-a@canteen.test'), {
      photoPath: `${CANTEEN_A}/${randomUUID()}.jpg`,
    });
    expect(res).toEqual({ status: 400, body: { error: 'INVALID_INPUT', hint: 'PHOTO_MISSING' } });
  });

  it('fails gracefully without an AI key, and the listing can still be created manually', async () => {
    const staff = await signedInClient('kantin-a@canteen.test', DEMO_PASSWORD);
    // Menu photos live in the canteen's menu/ folder (redesign D3).
    const path = `${CANTEEN_A}/menu/${randomUUID()}.jpg`;
    const up = await staff.storage
      .from('listing-photos')
      .upload(path, JPEG, { contentType: 'image/jpeg' });
    expect(up.error).toBeNull();
    uploaded.push(path);

    const { data } = await staff.auth.getSession();
    const draft = await post(data.session?.access_token ?? '', { photoPath: path });
    expect(draft).toEqual({ status: 503, body: { error: 'AI_UNAVAILABLE' } });

    const { data: listingId, error } = await staff.rpc('create_listing', {
      p_menu_item_id: ITEM_A,
      p_quantity: 4,
      p_discount_price: 7000,
      p_pickup_deadline: new Date(Date.now() + 2 * 3_600_000).toISOString(),
      p_title: 'Gado-gado (manual)',
    });
    expect(error).toBeNull();
    if (listingId) listings.push(listingId);
  });
});

describe('daily AI quota under concurrency', () => {
  it('lets exactly the limit through when 20 requests race', async () => {
    const staff = await signedInClient('kantin-b@canteen.test', DEMO_PASSWORD);
    const { data: who } = await staff.auth.getUser();
    const userId = who.user?.id ?? '';
    await admin.from('ai_usage').delete().eq('user_id', userId);
    try {
      const results = await Promise.all(
        Array.from({ length: 20 }, () =>
          admin.rpc('consume_ai_quota', {
            p_user_id: userId,
            p_kind: 'listing_draft',
            p_limit: 10,
          }),
        ),
      );
      expect(results.map((r) => r.error)).toEqual(Array(20).fill(null));
      expect(results.filter((r) => r.data === true)).toHaveLength(10);
      const { count } = await admin
        .from('ai_usage')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', userId);
      expect(count).toBe(10);
    } finally {
      await admin.from('ai_usage').delete().eq('user_id', userId);
    }
  });

  it('cannot be called by a signed-in user', async () => {
    const staff = await signedInClient('kantin-b@canteen.test', DEMO_PASSWORD);
    const { data: who } = await staff.auth.getUser();
    const { error } = await staff.rpc('consume_ai_quota', {
      p_user_id: who.user?.id ?? '',
      p_kind: 'listing_draft',
      p_limit: 100,
    });
    expect(error).not.toBeNull();
  });
});
