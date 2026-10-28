import type { SupabaseClient } from '@supabase/supabase-js';

import type { Database } from '@/lib/database.types';

import { adminClient, anonClient, uniqueEmail } from './helpers';

// Seeded canteen A menu item "Nasi Ayam Geprek" (normal price 18000).
const MENU_ITEM_ID = 'a1000000-0000-4000-8000-000000000001';
const CANTEEN_ID = 'a0000000-0000-4000-8000-00000000000a';
const PASSWORD = 'integration-pass-123';

const admin = adminClient();
const createdUsers: string[] = [];
const createdListings: string[] = [];

async function newStudent(): Promise<SupabaseClient<Database>> {
  const email = uniqueEmail('race');
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password: PASSWORD,
    email_confirm: true,
    user_metadata: { display_name: 'Race Student' },
  });
  if (error || !data.user) throw new Error(`createUser failed: ${error?.code ?? 'unknown'}`);
  createdUsers.push(data.user.id);
  const client = anonClient();
  const { error: signInError } = await client.auth.signInWithPassword({
    email,
    password: PASSWORD,
  });
  if (signInError) throw new Error(`sign-in failed: ${signInError.code ?? 'unknown'}`);
  return client;
}

async function newListing(quantity: number): Promise<string> {
  const { data, error } = await admin
    .from('listings')
    .insert({
      menu_item_id: MENU_ITEM_ID,
      canteen_id: CANTEEN_ID,
      title: 'Race listing',
      quantity_total: quantity,
      quantity_available: quantity,
      discount_price: 9000,
      pickup_deadline: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      status: 'active',
    })
    .select('id')
    .single();
  if (error) throw new Error(`listing insert failed: ${error.code}`);
  createdListings.push(data.id);
  return data.id;
}

async function stockOf(listingId: string): Promise<number> {
  const { data, error } = await admin
    .from('listings')
    .select('quantity_available')
    .eq('id', listingId)
    .single();
  if (error) throw new Error(error.code);
  return data.quantity_available;
}

afterAll(async () => {
  // Users cascade to their orders; then the listings can go.
  for (const id of createdUsers) await admin.auth.admin.deleteUser(id);
  if (createdListings.length) await admin.from('listings').delete().in('id', createdListings);
});

describe('reserve_listing under concurrency (local stack)', () => {
  it('lets exactly one of many parallel reservations take the last portion', async () => {
    const listingId = await newListing(1);
    const students = await Promise.all(Array.from({ length: 10 }, () => newStudent()));

    const results = await Promise.all(
      students.map((client) =>
        client.rpc('reserve_listing', { p_listing_id: listingId, p_quantity: 1 }),
      ),
    );

    const successes = results.filter((r) => r.error === null);
    const failures = results.filter((r) => r.error !== null);
    expect(successes).toHaveLength(1);
    expect(failures.map((r) => r.error?.message)).toEqual(
      Array.from({ length: 9 }, () => 'INSUFFICIENT_STOCK'),
    );
    expect(await stockOf(listingId)).toBe(0);

    const { count } = await admin
      .from('orders')
      .select('id', { count: 'exact', head: true })
      .eq('listing_id', listingId);
    expect(count).toBe(1);
  });

  it('never oversells when parallel requests ask for more than is left', async () => {
    const listingId = await newListing(5);
    const students = await Promise.all(Array.from({ length: 6 }, () => newStudent()));

    const results = await Promise.all(
      students.map((client) =>
        client.rpc('reserve_listing', { p_listing_id: listingId, p_quantity: 2 }),
      ),
    );

    const succeeded = results.filter((r) => r.error === null).length;
    expect(succeeded).toBe(2); // 2 + 2 = 4 of 5; a third request of 2 cannot fit
    expect(await stockOf(listingId)).toBe(1);
  });

  it('enforces the 3-active-orders limit even for parallel calls by one student', async () => {
    const listingId = await newListing(20);
    const student = await newStudent();

    const results = await Promise.all(
      Array.from({ length: 6 }, () =>
        student.rpc('reserve_listing', { p_listing_id: listingId, p_quantity: 1 }),
      ),
    );

    expect(results.filter((r) => r.error === null)).toHaveLength(3);
    expect(results.filter((r) => r.error?.message === 'LIMIT_REACHED')).toHaveLength(3);
    expect(await stockOf(listingId)).toBe(17);
  });

  it('returns stock exactly once when a cancel is retried in parallel', async () => {
    const listingId = await newListing(3);
    const student = await newStudent();
    const { data, error } = await student.rpc('reserve_listing', {
      p_listing_id: listingId,
      p_quantity: 2,
    });
    expect(error).toBeNull();
    const orderId = data?.[0]?.order_id;
    expect(orderId).toBeDefined();
    if (!orderId) return;

    const cancels = await Promise.all(
      Array.from({ length: 5 }, () => student.rpc('cancel_order', { p_order_id: orderId })),
    );
    expect(cancels.filter((r) => r.error === null)).toHaveLength(1);
    expect(cancels.filter((r) => r.error?.message === 'INVALID_STATUS')).toHaveLength(4);
    expect(await stockOf(listingId)).toBe(3);
  });
});
