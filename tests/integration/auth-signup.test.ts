import { adminClient, anonClient, DEMO_PASSWORD, signedInClient, uniqueEmail } from './helpers';

const createdUserIds: string[] = [];

afterAll(async () => {
  const admin = adminClient();
  for (const id of createdUserIds) {
    await admin.auth.admin.deleteUser(id);
  }
});

describe('student sign-up against the local stack', () => {
  it('creates a student profile even if metadata asks for another role', async () => {
    const client = anonClient();
    const email = uniqueEmail('signup');
    const { data, error } = await client.auth.signUp({
      email,
      password: 'a-strong-test-password',
      options: { data: { display_name: 'Integration Student', role: 'admin' } },
    });
    expect(error).toBeNull();
    expect(data.session).not.toBeNull();
    const userId = data.user?.id;
    expect(userId).toBeDefined();
    if (!userId) return;
    createdUserIds.push(userId);

    const { data: profile, error: profileError } = await client
      .from('profiles')
      .select('role, canteen_id, display_name, preferred_language')
      .eq('id', userId)
      .single();
    expect(profileError).toBeNull();
    expect(profile).toEqual({
      role: 'student',
      canteen_id: null,
      display_name: 'Integration Student',
      preferred_language: 'id',
    });

    // Role escalation through the REST API is rejected.
    const { error: escalateError } = await client
      .from('profiles')
      .update({ role: 'admin' })
      .eq('id', userId);
    expect(escalateError?.code).toBe('42501');

    const { data: after } = await client.from('profiles').select('role').eq('id', userId).single();
    expect(after?.role).toBe('student');
  });

  it('a student cannot read another user or any daily logs', async () => {
    const student = await signedInClient('student1@demo.test', DEMO_PASSWORD);
    const { data: profiles } = await student.from('profiles').select('id');
    expect(profiles).toHaveLength(1);

    const { data: logs, error } = await student.from('daily_logs').select('id');
    expect(error).toBeNull();
    expect(logs).toEqual([]);
  });

  it('seeded canteen staff see only their canteen logs', async () => {
    const staff = await signedInClient('kantin-a@canteen.test', DEMO_PASSWORD);
    const { data, error } = await staff
      .from('daily_logs')
      .select('menu_items!inner(canteen_id)')
      .limit(1000);
    expect(error).toBeNull();
    const canteenIds = new Set((data ?? []).map((row) => row.menu_items.canteen_id));
    expect([...canteenIds]).toEqual(['a0000000-0000-4000-8000-00000000000a']);
  });
});
