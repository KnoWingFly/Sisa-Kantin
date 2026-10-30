import { randomUUID } from 'node:crypto';

import type { SupabaseClient } from '@supabase/supabase-js';

import type { Database } from '@/lib/database.types';

import { adminClient, anonClient, DEMO_PASSWORD, signedInClient, uniqueEmail } from './helpers';

// Seeded fixtures (supabase/seed.sql).
const CANTEEN_A = 'a0000000-0000-4000-8000-00000000000a';
const CANTEEN_B = 'b0000000-0000-4000-8000-00000000000b';
const ITEM_A = 'a1000000-0000-4000-8000-000000000002'; // Nasi Goreng Spesial, 16000

// Smallest valid JPEG-ish payload is irrelevant to Storage; it checks size and MIME only.
const SMALL_JPEG = new Uint8Array([
  0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46, 0xff, 0xd9,
]);

const admin = adminClient();
const createdUsers: string[] = [];
const createdListings: string[] = [];
const uploaded: string[] = [];

let staffA: SupabaseClient<Database>;
let staffB: SupabaseClient<Database>;

async function newStudent(): Promise<SupabaseClient<Database>> {
  const email = uniqueEmail('flow');
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password: 'integration-pass-123',
    email_confirm: true,
    user_metadata: { display_name: 'Flow Student' },
  });
  if (error || !data.user) throw new Error(`createUser failed: ${error?.code ?? 'unknown'}`);
  createdUsers.push(data.user.id);
  const client = anonClient();
  const { error: signInError } = await client.auth.signInWithPassword({
    email,
    password: 'integration-pass-123',
  });
  if (signInError) throw new Error('sign-in failed');
  return client;
}

beforeAll(async () => {
  staffA = await signedInClient('kantin-a@canteen.test', DEMO_PASSWORD);
  staffB = await signedInClient('kantin-b@canteen.test', DEMO_PASSWORD);
});

afterAll(async () => {
  // Detach the test photo from the seeded menu item before removing the object.
  await admin.from('menu_items').update({ photo_path: null }).eq('id', ITEM_A);
  for (const id of createdUsers) await admin.auth.admin.deleteUser(id);
  if (createdListings.length) await admin.from('listings').delete().in('id', createdListings);
  if (uploaded.length) await admin.storage.from('listing-photos').remove(uploaded);
});

describe('canteen flow against the local stack', () => {
  it('logs production, publishes a listing with a photo, and confirms a pickup once', async () => {
    const today = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Jakarta',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
    const { error: logError } = await staffA.rpc('upsert_daily_logs', {
      p_log_date: today,
      p_entries: [{ menu_item_id: ITEM_A, produced: 40, sold: 33 }],
    });
    expect(logError).toBeNull();

    // The photo belongs to the menu item (redesign D3); the listing snapshots it.
    const path = `${CANTEEN_A}/menu/${randomUUID()}.jpg`;
    const { error: uploadError } = await staffA.storage
      .from('listing-photos')
      .upload(path, SMALL_JPEG, { contentType: 'image/jpeg' });
    expect(uploadError).toBeNull();
    uploaded.push(path);

    const student = await newStudent();
    // Not listed yet: a student cannot read the menu photo.
    const { error: earlyError } = await student.storage
      .from('listing-photos')
      .createSignedUrl(path, 60);
    expect(earlyError).not.toBeNull();

    const { error: menuError } = await staffA
      .from('menu_items')
      .update({ photo_path: path, description: 'Nasi goreng spesial, telur dan ayam.' })
      .eq('id', ITEM_A);
    expect(menuError).toBeNull();

    const { data: listingId, error: createError } = await staffA.rpc('create_listing', {
      p_menu_item_id: ITEM_A,
      p_quantity: 7,
      p_discount_price: 9000,
      p_pickup_deadline: new Date(Date.now() + 2 * 3_600_000).toISOString(),
    });
    expect(createError).toBeNull();
    if (!listingId) return;
    createdListings.push(listingId);

    const { data: listingRow } = await admin
      .from('listings')
      .select('photo_path, description')
      .eq('id', listingId)
      .single();
    expect(listingRow).toEqual({
      photo_path: path,
      description: 'Nasi goreng spesial, telur dan ayam.',
    });

    // A referenced object cannot be deleted through the Storage API, even by its owner.
    await staffA.storage.from('listing-photos').remove([path]);
    const { data: stillThere } = await admin.storage
      .from('listing-photos')
      .list(`${CANTEEN_A}/menu`, { search: path.split('/').pop() });
    expect(stillThere?.length).toBe(1);
    // Renaming it would break the listing just the same, so that is refused too.
    const moved = await staffA.storage
      .from('listing-photos')
      .move(path, `${CANTEEN_A}/menu/${randomUUID()}.jpg`);
    expect(moved.error).not.toBeNull();
    const { data: afterMove } = await admin.storage
      .from('listing-photos')
      .list(`${CANTEEN_A}/menu`, { search: path.split('/').pop() });
    expect(afterMove?.length).toBe(1);

    // Students can read the photo of an active listing through a signed URL.
    const { data: signed, error: signError } = await student.storage
      .from('listing-photos')
      .createSignedUrl(path, 60);
    expect(signError).toBeNull();
    expect(signed?.signedUrl).toContain('/storage/v1/object/sign/listing-photos/');

    const { data: reserved, error: reserveError } = await student.rpc('reserve_listing', {
      p_listing_id: listingId,
      p_quantity: 2,
    });
    expect(reserveError).toBeNull();
    const code = reserved?.[0]?.pickup_code;
    expect(code).toMatch(/^[A-HJ-NP-Z2-9]{8}$/);
    if (!code) return;

    // Canteen B gets the same answer as for a code that does not exist.
    const wrongCanteen = await staffB.rpc('confirm_pickup', { p_code: code });
    expect(wrongCanteen.error?.message).toBe('INVALID_CODE');

    const typed = `${code.slice(0, 4).toLowerCase()}-${code.slice(4)}`;
    const first = await staffA.rpc('confirm_pickup', { p_code: typed });
    expect(first.error).toBeNull();
    expect(first.data?.[0]?.total_due).toBe(18000);

    const second = await staffA.rpc('confirm_pickup', { p_code: code });
    expect(second.error?.message).toBe('ALREADY_PICKED_UP');

    const { data: summary } = await staffA.rpc('get_canteen_today_summary');
    expect(summary?.[0]?.picked_up_portions).toBeGreaterThanOrEqual(2);

    const { data: mine } = await student.rpc('get_my_orders');
    expect(mine?.[0]?.status).toBe('picked_up');
  });

  it('keeps photos inside each canteen folder', async () => {
    const pathA = `${CANTEEN_A}/${randomUUID()}.jpg`;
    const up = await staffA.storage
      .from('listing-photos')
      .upload(pathA, SMALL_JPEG, { contentType: 'image/jpeg' });
    expect(up.error).toBeNull();
    uploaded.push(pathA);

    // Canteen B cannot write into A's folder, read A's unlisted photo, or delete it.
    const spoof = await staffB.storage
      .from('listing-photos')
      .upload(`${CANTEEN_A}/${randomUUID()}.jpg`, SMALL_JPEG, { contentType: 'image/jpeg' });
    expect(spoof.error).not.toBeNull();

    const read = await staffB.storage.from('listing-photos').download(pathA);
    expect(read.error).not.toBeNull();

    const removed = await staffB.storage.from('listing-photos').remove([pathA]);
    expect(removed.data ?? []).toHaveLength(0);
    const stillThere = await staffA.storage.from('listing-photos').download(pathA);
    expect(stillThere.error).toBeNull();

    // Students cannot upload at all.
    const student = await newStudent();
    const studentUpload = await student.storage
      .from('listing-photos')
      .upload(`${CANTEEN_B}/${randomUUID()}.jpg`, SMALL_JPEG, { contentType: 'image/jpeg' });
    expect(studentUpload.error).not.toBeNull();
  });

  it('rejects oversized and non-image uploads at the bucket', async () => {
    const tooBig = new Uint8Array(2 * 1024 * 1024 + 1);
    const big = await staffA.storage
      .from('listing-photos')
      .upload(`${CANTEEN_A}/${randomUUID()}.jpg`, tooBig, { contentType: 'image/jpeg' });
    expect(big.error).not.toBeNull();

    const pdf = await staffA.storage
      .from('listing-photos')
      .upload(`${CANTEEN_A}/${randomUUID()}.jpg`, SMALL_JPEG, { contentType: 'application/pdf' });
    expect(pdf.error).not.toBeNull();
  });
});
