import { randomUUID } from 'node:crypto';

import { createClient } from '@supabase/supabase-js';

import type { Database } from '@/lib/database.types';

import { adminClient, anonClient, DEMO_PASSWORD, localStack, signedInClient } from './helpers';

// Admin Edge Functions against the real local stack (functions served by `supabase start`).
const CANTEEN_LOGIN_DOMAIN = 'canteen.test'; // must match supabase/functions/_shared/admin/common.ts
const service = adminClient();
const createdCanteens: string[] = [];

type Reply = { status: number; body: Record<string, unknown> | null };

async function call(fn: string, token: string | null, body: unknown): Promise<Reply> {
  const { apiUrl, anonKey } = localStack();
  const headers: Record<string, string> = { 'Content-Type': 'application/json', apikey: anonKey };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${apiUrl}/functions/v1/${fn}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });
  return { status: res.status, body: (await res.json().catch(() => null)) as Reply['body'] };
}

async function tokenOf(email: string, password = DEMO_PASSWORD): Promise<string> {
  const client = await signedInClient(email, password);
  const { data } = await client.auth.getSession();
  if (!data.session) throw new Error('no session');
  return data.session.access_token;
}

async function signIn(loginId: string, password: string) {
  return anonClient().auth.signInWithPassword({
    email: `${loginId}@${CANTEEN_LOGIN_DOMAIN}`,
    password,
  });
}

function newLoginId(): string {
  return `it-${randomUUID().slice(0, 8)}`;
}

async function create(token: string, overrides: Record<string, unknown> = {}) {
  const loginId = newLoginId();
  const reply = await call('admin-create-canteen', token, {
    name: `IT Kantin ${loginId}`,
    location: 'Gedung Uji',
    loginId,
    isActive: true,
    ...overrides,
  });
  const canteen = reply.body?.canteen as { id: string } | undefined;
  if (canteen) createdCanteens.push(canteen.id);
  return { reply, loginId: (overrides.loginId as string | undefined) ?? loginId };
}

let adminToken = '';
beforeAll(async () => {
  adminToken = await tokenOf('admin@demo.test');
});

afterAll(async () => {
  for (const id of createdCanteens) {
    await service.from('admin_audit_log').delete().eq('canteen_id', id);
    await service.from('listings').delete().eq('canteen_id', id);
    const { data: profiles } = await service.from('profiles').select('id').eq('canteen_id', id);
    for (const p of profiles ?? []) await service.auth.admin.deleteUser(p.id);
    await service.from('canteens').delete().eq('id', id);
  }
});

describe('admin-create-canteen', () => {
  it('creates the canteen and its login, with a generated password returned once', async () => {
    const { reply, loginId } = await create(adminToken);
    expect(reply.status).toBe(201);
    const password = reply.body?.password;
    expect(typeof password).toBe('string');
    expect((password as string).length).toBeGreaterThanOrEqual(10);
    expect(reply.body?.loginId).toBe(loginId);

    const session = await signIn(loginId, password as string);
    expect(session.error).toBeNull();

    const canteenId = (reply.body?.canteen as { id: string }).id;
    const { data: profile } = await service
      .from('profiles')
      .select('role, canteen_id')
      .eq('id', session.data.user?.id ?? '')
      .single();
    expect(profile).toEqual({ role: 'canteen', canteen_id: canteenId });
    const { data: audit } = await service
      .from('admin_audit_log')
      .select('action, details')
      .eq('canteen_id', canteenId);
    expect(audit?.map((a) => a.action)).toEqual(['canteen_created']);
    expect(JSON.stringify(audit)).not.toContain(password as string);
  });

  it('uses a chosen password and does not echo it', async () => {
    const { reply, loginId } = await create(adminToken, { password: 'Chosen-pass-2026' });
    expect(reply.status).toBe(201);
    expect(reply.body).not.toHaveProperty('password');
    expect((await signIn(loginId, 'Chosen-pass-2026')).error).toBeNull();
  });

  it('rejects a duplicate login id and leaves no orphan canteen or user', async () => {
    const first = await create(adminToken);
    const loginId = first.loginId;
    const before = await service.from('canteens').select('id', { count: 'exact', head: true });
    const second = await call('admin-create-canteen', adminToken, {
      name: 'IT Duplicate',
      location: 'Gedung Uji',
      loginId,
      isActive: true,
    });
    expect(second).toEqual({ status: 409, body: { error: 'LOGIN_ID_TAKEN' } });
    const after = await service.from('canteens').select('id', { count: 'exact', head: true });
    expect(after.count).toBe(before.count);
    const { data: dup } = await service.from('canteens').select('id').eq('name', 'IT Duplicate');
    expect(dup).toEqual([]);
  });

  it('removes the canteen when the auth user cannot be created', async () => {
    // An auth user with the internal email already exists, but no canteen has this login id.
    const loginId = newLoginId();
    const email = `${loginId}@${CANTEEN_LOGIN_DOMAIN}`;
    const { data } = await service.auth.admin.createUser({
      email,
      password: 'Squatter-pass-1',
      email_confirm: true,
    });
    // Not a plain student, so it cannot be reclaimed.
    await service.from('profiles').update({ role: 'admin' }).eq('id', data.user?.id ?? '');
    try {
      const reply = await call('admin-create-canteen', adminToken, {
        name: `IT Orphan ${loginId}`,
        location: 'Gedung Uji',
        loginId,
        isActive: true,
      });
      expect(reply.status).toBe(409);
      const { data: leftover } = await service
        .from('canteens')
        .select('id')
        .eq('login_id', loginId);
      expect(leftover).toEqual([]);
    } finally {
      if (data.user) await service.auth.admin.deleteUser(data.user.id);
    }
  });

  it('rejects weak passwords and invalid input', async () => {
    const weak = await call('admin-create-canteen', adminToken, {
      name: 'IT Weak',
      location: 'Gedung Uji',
      loginId: newLoginId(),
      password: 'short',
      isActive: true,
    });
    expect(weak).toEqual({ status: 400, body: { error: 'WEAK_PASSWORD' } });
    for (const bad of [
      { loginId: 'Has Space' },
      { loginId: 'ab' },
      { name: 'x' },
      { location: '' },
      { extra: 'field' },
    ]) {
      const reply = await call('admin-create-canteen', adminToken, {
        name: 'IT Invalid',
        location: 'Gedung Uji',
        loginId: newLoginId(),
        isActive: true,
        ...bad,
      });
      expect(reply).toEqual({ status: 400, body: { error: 'VALIDATION_ERROR' } });
    }
    const { data } = await service.from('canteens').select('id').in('name', ['IT Weak', 'IT Invalid']);
    expect(data).toEqual([]);
  });

  it('creates an inactive canteen whose login is blocked', async () => {
    const { reply, loginId } = await create(adminToken, {
      isActive: false,
      password: 'Inactive-pass-1',
    });
    expect(reply.status).toBe(201);
    const session = await signIn(loginId, 'Inactive-pass-1');
    expect(session.error?.code).toBe('user_banned');
  });

  it('rejects everyone who is not an admin', async () => {
    const body = { name: 'IT Nope', location: 'Gedung Uji', loginId: newLoginId(), isActive: true };
    expect((await call('admin-create-canteen', null, body)).status).toBe(401);
    expect((await call('admin-create-canteen', 'not-a-token', body)).status).toBe(401);
    expect(await call('admin-create-canteen', await tokenOf('student1@demo.test'), body)).toEqual({
      status: 403,
      body: { error: 'NOT_ADMIN' },
    });
    expect((await call('admin-create-canteen', await tokenOf('kantin-a@canteen.test'), body)).status).toBe(
      403,
    );
    const { data } = await service.from('canteens').select('id').eq('name', 'IT Nope');
    expect(data).toEqual([]);
  });
});

describe('admin-reset-canteen-password', () => {
  it('invalidates the old password and accepts the new one', async () => {
    const { reply, loginId } = await create(adminToken, { password: 'Old-password-12' });
    const canteenId = (reply.body?.canteen as { id: string }).id;

    const reset = await call('admin-reset-canteen-password', adminToken, {
      canteenId,
      password: 'New-password-34',
    });
    expect(reset).toEqual({ status: 200, body: {} });
    expect((await signIn(loginId, 'Old-password-12')).error?.code).toBe('invalid_credentials');
    expect((await signIn(loginId, 'New-password-34')).error).toBeNull();

    const generated = await call('admin-reset-canteen-password', adminToken, { canteenId });
    const password = generated.body?.password;
    expect(generated.status).toBe(200);
    expect(typeof password).toBe('string');
    expect((await signIn(loginId, password as string)).error).toBeNull();

    const { data: audit } = await service
      .from('admin_audit_log')
      .select('action, details')
      .eq('canteen_id', canteenId)
      .eq('action', 'password_reset');
    expect(audit).toHaveLength(2);
    expect(JSON.stringify(audit)).not.toContain('password":');
  });

  it('rejects weak passwords, unknown canteens and non-admins', async () => {
    const { reply } = await create(adminToken);
    const canteenId = (reply.body?.canteen as { id: string }).id;
    expect(
      await call('admin-reset-canteen-password', adminToken, { canteenId, password: 'short' }),
    ).toEqual({ status: 400, body: { error: 'WEAK_PASSWORD' } });
    expect(
      await call('admin-reset-canteen-password', adminToken, { canteenId: randomUUID() }),
    ).toEqual({ status: 404, body: { error: 'CANTEEN_NOT_FOUND' } });
    expect(
      (
        await call('admin-reset-canteen-password', await tokenOf('student1@demo.test'), {
          canteenId,
        })
      ).status,
    ).toBe(403);
  });
});

describe('admin-set-canteen-active', () => {
  it('blocks the login and the live session on deactivation, and restores the login on reactivation', async () => {
    const { reply, loginId } = await create(adminToken, { password: 'Toggle-pass-12' });
    const canteenId = (reply.body?.canteen as { id: string }).id;
    const staff = await signIn(loginId, 'Toggle-pass-12');
    expect(staff.error).toBeNull();
    const staffToken = staff.data.session?.access_token ?? '';

    // An active offer for the canteen, to be closed by the deactivation.
    const { data: item } = await service
      .from('menu_items')
      .insert({ canteen_id: canteenId, name: 'IT Item', normal_price: 20000, category: 'Nasi' })
      .select('id')
      .single();
    await service.from('listings').insert({
      menu_item_id: item?.id ?? '',
      canteen_id: canteenId,
      title: 'IT Item',
      quantity_total: 4,
      quantity_available: 4,
      discount_price: 10000,
      pickup_deadline: new Date(Date.now() + 3_600_000).toISOString(),
      status: 'active',
    });

    const off = await call('admin-set-canteen-active', adminToken, { canteenId, active: false });
    expect(off).toEqual({
      status: 200,
      body: { active: false, closedListings: 1, cancelledOrders: 0 },
    });
    expect((await signIn(loginId, 'Toggle-pass-12')).error?.code).toBe('user_banned');

    // The staff member's access token is still valid, but the database no longer accepts it.
    const { apiUrl, anonKey } = localStack();
    const staffClient = createClient<Database>(apiUrl, anonKey, {
      global: { headers: { Authorization: `Bearer ${staffToken}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const created = await staffClient.rpc('create_listing', {
      p_menu_item_id: item?.id ?? '',
      p_quantity: 1,
      p_discount_price: 9000,
      p_pickup_deadline: new Date(Date.now() + 3_600_000).toISOString(),
    });
    expect(created.error?.message).toBe('NOT_ALLOWED');
    const predict = await call('predict-surplus', staffToken, {});
    // Auth already refuses a banned user's token (401); 403 would be the handler's own check.
    expect([401, 403]).toContain(predict.status);

    // Safe to retry.
    const again = await call('admin-set-canteen-active', adminToken, { canteenId, active: false });
    expect(again.body).toEqual({ active: false, closedListings: 0, cancelledOrders: 0 });

    const on = await call('admin-set-canteen-active', adminToken, { canteenId, active: true });
    expect(on.status).toBe(200);
    expect((await signIn(loginId, 'Toggle-pass-12')).error).toBeNull();
    const { data: listings } = await service
      .from('listings')
      .select('status')
      .eq('canteen_id', canteenId);
    expect(listings).toEqual([{ status: 'closed' }]);
  });

  it('rejects non-admins and unknown canteens', async () => {
    const { reply } = await create(adminToken);
    const canteenId = (reply.body?.canteen as { id: string }).id;
    expect(
      (
        await call('admin-set-canteen-active', await tokenOf('kantin-a@canteen.test'), {
          canteenId,
          active: false,
        })
      ).status,
    ).toBe(403);
    expect(
      await call('admin-set-canteen-active', adminToken, { canteenId: randomUUID(), active: false }),
    ).toEqual({ status: 404, body: { error: 'CANTEEN_NOT_FOUND' } });
    const { data } = await service.from('canteens').select('is_active').eq('id', canteenId).single();
    expect(data?.is_active).toBe(true);
  });
});

describe('inactive canteen with a login that is not banned (RPC-only deactivation)', () => {
  it('is rejected by predict-surplus and generate-listing-draft', async () => {
    const { reply, loginId } = await create(adminToken, { password: 'Inactive-fn-pass1' });
    const canteenId = (reply.body?.canteen as { id: string }).id;
    const staff = await signIn(loginId, 'Inactive-fn-pass1');
    const staffToken = staff.data.session?.access_token ?? '';
    expect((await call('predict-surplus', staffToken, {})).status).toBe(200);

    // Only the RPC runs here: no ban, as if the second step of admin-set-canteen-active had failed.
    const admin = await signedInClient('admin@demo.test', DEMO_PASSWORD);
    const off = await admin.rpc('admin_deactivate_canteen', { p_canteen_id: canteenId });
    expect(off.error).toBeNull();

    expect(await call('predict-surplus', staffToken, {})).toEqual({
      status: 403,
      body: { error: 'NOT_ALLOWED' },
    });
    const draft = await call('generate-listing-draft', staffToken, {
      photoPath: `${canteenId}/menu/${randomUUID()}.jpg`,
    });
    expect(draft.status).toBe(403);
  });
});

describe('internal login domain', () => {
  it('reclaims an address squatted by an unused student account', async () => {
    const loginId = newLoginId();
    const squat = await anonClient().auth.signUp({
      email: `${loginId}@${CANTEEN_LOGIN_DOMAIN}`,
      password: 'Squat-pass-12345',
    });
    expect(squat.data.user).not.toBeNull();
    const { reply } = await create(adminToken, { loginId, password: 'Reclaimed-pass-1' });
    expect(reply.status).toBe(201);
    expect((await signIn(loginId, 'Reclaimed-pass-1')).error).toBeNull();
    expect((await signIn(loginId, 'Squat-pass-12345')).error?.code).toBe('invalid_credentials');
  });
});
