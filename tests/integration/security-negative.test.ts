import { randomUUID } from 'node:crypto';

import type { SupabaseClient } from '@supabase/supabase-js';

import type { Database } from '@/lib/database.types';

import {
  adminClient,
  anonClient,
  DEMO_PASSWORD,
  localStack,
  signedInClient,
  uniqueEmail,
} from './helpers';

// Attacks through the real HTTP API with real signed-in clients, one place for the
// Phase 6 security pass: role escalation, cross-tenant reads, expired deadlines,
// replayed pickup codes, oversized uploads and unauthenticated function calls.
const CANTEEN_A = 'a0000000-0000-4000-8000-00000000000a';
const CANTEEN_B = 'b0000000-0000-4000-8000-00000000000b';
const ITEM_A = 'a1000000-0000-4000-8000-000000000003'; // Mie Ayam, Rp 15.000
const PASSWORD = 'integration-pass-123';

type Client = SupabaseClient<Database>;
const admin = adminClient();
const users: string[] = [];
const listings: string[] = [];
const uploads: string[] = [];

async function newStudent(metadata: Record<string, unknown> = {}): Promise<{
  client: Client;
  id: string;
}> {
  const email = uniqueEmail('neg');
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password: PASSWORD,
    email_confirm: true,
    user_metadata: { display_name: 'Negative Test', ...metadata },
  });
  if (error || !data.user) throw new Error(`createUser failed: ${error?.code ?? 'unknown'}`);
  users.push(data.user.id);
  const client = anonClient();
  const signIn = await client.auth.signInWithPassword({ email, password: PASSWORD });
  if (signIn.error) throw new Error('sign-in failed');
  return { client, id: data.user.id };
}

async function newListing(deadlineMs = 60 * 60 * 1000): Promise<string> {
  const { data, error } = await admin
    .from('listings')
    .insert({
      menu_item_id: ITEM_A,
      canteen_id: CANTEEN_A,
      title: 'Negative test listing',
      quantity_total: 5,
      quantity_available: 5,
      discount_price: 8000,
      pickup_deadline: new Date(Date.now() + deadlineMs).toISOString(),
      status: 'active',
    })
    .select('id')
    .single();
  if (error) throw new Error(`listing insert failed: ${error.code}`);
  listings.push(data.id);
  return data.id;
}

async function reserve(client: Client, listingId: string) {
  const { data, error } = await client.rpc('reserve_listing', {
    p_listing_id: listingId,
    p_quantity: 1,
  });
  if (error || !data?.[0]) throw new Error(`reserve failed: ${error?.message ?? 'no row'}`);
  return data[0];
}

async function roleOf(id: string) {
  const { data } = await admin.from('profiles').select('role, canteen_id').eq('id', id).single();
  return data;
}

let staffA: Client;
let staffB: Client;
let staffAId: string;

beforeAll(async () => {
  staffA = await signedInClient('kantin-a@canteen.test', DEMO_PASSWORD);
  staffB = await signedInClient('kantin-b@canteen.test', DEMO_PASSWORD);
  staffAId = (await staffA.auth.getUser()).data.user?.id ?? '';
});

afterAll(async () => {
  if (listings.length) {
    await admin.from('orders').delete().in('listing_id', listings);
    await admin.from('listings').delete().in('id', listings);
  }
  if (uploads.length) await admin.storage.from('listing-photos').remove(uploads);
  for (const id of users) await admin.auth.admin.deleteUser(id);
});

describe('role escalation', () => {
  it('a student cannot make themselves admin or join a canteen', async () => {
    const { client, id } = await newStudent();
    const role = await client.from('profiles').update({ role: 'admin' }).eq('id', id);
    expect(role.error).not.toBeNull();
    const canteen = await client.from('profiles').update({ canteen_id: CANTEEN_A }).eq('id', id);
    expect(canteen.error).not.toBeNull();
    expect(await roleOf(id)).toEqual({ role: 'student', canteen_id: null });
  });

  it('sign-up metadata cannot choose a role', async () => {
    const { id } = await newStudent({ role: 'admin', canteen_id: CANTEEN_A });
    expect(await roleOf(id)).toEqual({ role: 'student', canteen_id: null });
  });

  it('canteen staff cannot promote themselves or move to another canteen', async () => {
    expect(
      (await staffA.from('profiles').update({ role: 'admin' }).eq('id', staffAId)).error,
    ).not.toBeNull();
    expect(
      (await staffA.from('profiles').update({ canteen_id: CANTEEN_B }).eq('id', staffAId)).error,
    ).not.toBeNull();
    expect(await roleOf(staffAId)).toEqual({ role: 'canteen', canteen_id: CANTEEN_A });
  });

  it('students cannot use canteen or admin RPCs, nor write listings directly', async () => {
    const { client } = await newStudent();
    const create = await client.rpc('create_listing', {
      p_menu_item_id: ITEM_A,
      p_quantity: 1,
      p_discount_price: 1000,
      p_pickup_deadline: new Date(Date.now() + 3_600_000).toISOString(),
    });
    expect(create.error?.message).toBe('NOT_ALLOWED');
    expect((await client.rpc('confirm_pickup', { p_code: 'ABCD2345' })).error?.message).toBe(
      'NOT_ALLOWED',
    );
    expect((await client.rpc('get_campus_impact')).error?.message).toBe('NOT_ALLOWED');
    const direct = await client.from('listings').insert({
      menu_item_id: ITEM_A,
      canteen_id: CANTEEN_A,
      title: 'x',
      quantity_total: 1,
      quantity_available: 1,
      discount_price: 1,
      pickup_deadline: new Date(Date.now() + 3_600_000).toISOString(),
      status: 'active',
    });
    expect(direct.error).not.toBeNull();
  });
});

describe('cross-tenant reads', () => {
  it("students and other canteens cannot see someone else's order or code", async () => {
    const listing = await newListing();
    const owner = await newStudent();
    const other = await newStudent();
    const order = await reserve(owner.client, listing);

    // Positive control: the same query works for the owner.
    const byOwner = await owner.client.from('orders').select('id').eq('id', order.order_id);
    expect(byOwner.error).toBeNull();
    expect(byOwner.data).toHaveLength(1);
    const byOther = await other.client.from('orders').select('id').eq('id', order.order_id);
    expect(byOther.error).toBeNull();
    expect(byOther.data).toEqual([]);
    // Codes are never readable through the table API, not even your own (RPCs only).
    const codes = await other.client.from('orders').select('pickup_code').limit(1);
    expect(codes.error).not.toBeNull();
    const byCanteenA = await staffA.from('orders').select('id').eq('id', order.order_id);
    expect(byCanteenA.data).toHaveLength(1);
    const byCanteenB = await staffB.from('orders').select('id').eq('id', order.order_id);
    expect(byCanteenB.error).toBeNull();
    expect(byCanteenB.data).toEqual([]);
    // Canteen B cannot redeem canteen A's code either.
    const redeem = await staffB.rpc('confirm_pickup', { p_code: order.pickup_code });
    expect(redeem.error?.message).toBe('INVALID_CODE');
  });

  it("canteen B cannot read canteen A's daily logs or AI usage", async () => {
    const query = (client: Client) =>
      client
        .from('daily_logs')
        .select('id, menu_items!inner(canteen_id)')
        .eq('menu_items.canteen_id', CANTEEN_A);
    const own = await query(staffA);
    expect(own.error).toBeNull();
    expect(own.data?.length).toBeGreaterThan(0);
    const foreign = await query(staffB);
    expect(foreign.error).toBeNull();
    expect(foreign.data).toEqual([]);

    // Give staff A a usage row, then check only A can see it.
    const { data: row, error } = await admin
      .from('ai_usage')
      .insert({ user_id: staffAId, kind: 'listing_draft' })
      .select('id')
      .single();
    expect(error).toBeNull();
    try {
      const mine = await staffA
        .from('ai_usage')
        .select('id')
        .eq('id', row?.id ?? 0);
      expect(mine.data).toHaveLength(1);
      const theirs = await staffB
        .from('ai_usage')
        .select('id')
        .eq('id', row?.id ?? 0);
      expect(theirs.error).toBeNull();
      expect(theirs.data).toEqual([]);
    } finally {
      await admin
        .from('ai_usage')
        .delete()
        .eq('id', row?.id ?? 0);
    }
  });

  it('anonymous callers read nothing private', async () => {
    const anon = anonClient();
    for (const table of ['orders', 'profiles', 'daily_logs', 'ai_usage', 'predictions'] as const) {
      const { data, error } = await anon.from(table).select('*').limit(1);
      // Refused outright (no table privilege), not merely filtered.
      expect(error?.code).toBe('42501');
      expect(data).toBeNull();
    }
  });
});

describe('deadlines and replayed codes', () => {
  it('cannot reserve after the deadline, nor confirm an overdue order', async () => {
    const listing = await newListing();
    const student = await newStudent();
    const order = await reserve(student.client, listing);
    // Move the deadline into the past (as time passing would), before expiry runs.
    await admin
      .from('listings')
      .update({ pickup_deadline: new Date(Date.now() - 60_000).toISOString() })
      .eq('id', listing);

    const late = await (
      await newStudent()
    ).client.rpc('reserve_listing', {
      p_listing_id: listing,
      p_quantity: 1,
    });
    expect(late.error?.message).toBe('DEADLINE_PASSED');
    const confirm = await staffA.rpc('confirm_pickup', { p_code: order.pickup_code });
    expect(confirm.error?.message).toBe('DEADLINE_PASSED');
  });

  it('a pickup code works once', async () => {
    const listing = await newListing();
    const student = await newStudent();
    const order = await reserve(student.client, listing);
    expect((await staffA.rpc('confirm_pickup', { p_code: order.pickup_code })).error).toBeNull();
    const replay = await staffA.rpc('confirm_pickup', { p_code: order.pickup_code });
    expect(replay.error?.message).toBe('ALREADY_PICKED_UP');
    // The student cannot cancel a collected order to get stock back.
    const cancel = await student.client.rpc('cancel_order', { p_order_id: order.order_id });
    expect(cancel.error?.message).toBe('INVALID_STATUS');
  });
});

describe('uploads', () => {
  const JPEG_HEAD = [0xff, 0xd8, 0xff, 0xe0];

  it('rejects oversized files, non-images and other canteens folders', async () => {
    // Positive control: a small JPEG in the staff member's own folder is accepted.
    const ok = `${CANTEEN_A}/${randomUUID()}.jpg`;
    const r0 = await staffA.storage
      .from('listing-photos')
      .upload(ok, new Uint8Array(JPEG_HEAD), { contentType: 'image/jpeg' });
    expect(r0.error).toBeNull();
    uploads.push(ok);

    const big = new Uint8Array(2 * 1024 * 1024 + 1);
    big.set(JPEG_HEAD);
    const tooBig = `${CANTEEN_A}/${randomUUID()}.jpg`;
    const r1 = await staffA.storage
      .from('listing-photos')
      .upload(tooBig, big, { contentType: 'image/jpeg' });
    if (!r1.error) uploads.push(tooBig);
    expect(r1.error?.message).toMatch(/size|large/i);

    const html = `${CANTEEN_A}/${randomUUID()}.jpg`;
    const r2 = await staffA.storage
      .from('listing-photos')
      .upload(html, new TextEncoder().encode('<script>'), { contentType: 'text/html' });
    if (!r2.error) uploads.push(html);
    expect(r2.error?.message).toMatch(/mime|type/i);

    const foreign = `${CANTEEN_B}/${randomUUID()}.jpg`;
    const r3 = await staffA.storage
      .from('listing-photos')
      .upload(foreign, new Uint8Array(JPEG_HEAD), { contentType: 'image/jpeg' });
    if (!r3.error) uploads.push(foreign);
    expect(r3.error?.message).toMatch(/row-level security|policy/i);

    // The menu/ sub-folder is pinned to the caller's canteen too.
    const foreignMenu = `${CANTEEN_B}/menu/${randomUUID()}.jpg`;
    const r3b = await staffA.storage
      .from('listing-photos')
      .upload(foreignMenu, new Uint8Array(JPEG_HEAD), { contentType: 'image/jpeg' });
    if (!r3b.error) uploads.push(foreignMenu);
    expect(r3b.error?.message).toMatch(/row-level security|policy/i);

    // Deleting: an unreferenced own object can be removed; another canteen's cannot.
    const spare = `${CANTEEN_A}/menu/${randomUUID()}.jpg`;
    expect(
      (
        await staffA.storage
          .from('listing-photos')
          .upload(spare, new Uint8Array(JPEG_HEAD), { contentType: 'image/jpeg' })
      ).error,
    ).toBeNull();
    uploads.push(spare);
    await staffB.storage.from('listing-photos').remove([spare]);
    const name = spare.split('/').pop();
    const afterForeign = await admin.storage
      .from('listing-photos')
      .list(`${CANTEEN_A}/menu`, { search: name });
    expect(afterForeign.data?.length).toBe(1);
    await staffA.storage.from('listing-photos').remove([spare]);
    const afterOwn = await admin.storage
      .from('listing-photos')
      .list(`${CANTEEN_A}/menu`, { search: name });
    expect(afterOwn.data?.length).toBe(0);

    const { client } = await newStudent();
    const asStudent = `${CANTEEN_A}/${randomUUID()}.jpg`;
    const r4 = await client.storage
      .from('listing-photos')
      .upload(asStudent, new Uint8Array(JPEG_HEAD), { contentType: 'image/jpeg' });
    if (!r4.error) uploads.push(asStudent);
    expect(r4.error?.message).toMatch(/row-level security|policy/i);
  });
});

describe('Edge Functions without a valid session', () => {
  // Bodies that pass each function's schema, so only the session decides.
  it.each([
    ['predict-surplus', {}],
    ['generate-listing-draft', { photoPath: `${CANTEEN_A}/${randomUUID()}.jpg` }],
  ])('%s rejects missing, anon-key and forged tokens', async (name, payload) => {
    const { apiUrl, anonKey } = localStack();
    const url = `${apiUrl}/functions/v1/${name}`;
    const body = JSON.stringify(payload);
    const none = await fetch(url, {
      method: 'POST',
      headers: { apikey: anonKey, 'Content-Type': 'application/json' },
      body,
    });
    expect(none.status).toBe(401);
    const anon = await fetch(url, {
      method: 'POST',
      headers: {
        apikey: anonKey,
        Authorization: `Bearer ${anonKey}`,
        'Content-Type': 'application/json',
      },
      body,
    });
    expect(anon.status).toBe(401);
    const forged = await fetch(url, {
      method: 'POST',
      headers: {
        apikey: anonKey,
        Authorization: 'Bearer eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ4In0.invalid',
        'Content-Type': 'application/json',
      },
      body,
    });
    expect(forged.status).toBe(401);

    // A token whose session was signed out is refused by the functions' own check.
    const { client } = await newStudent();
    const token = (await client.auth.getSession()).data.session?.access_token ?? '';
    await client.auth.signOut();
    const revoked = await fetch(url, {
      method: 'POST',
      headers: {
        apikey: anonKey,
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body,
    });
    expect(revoked.status).toBe(401);
  });
});
