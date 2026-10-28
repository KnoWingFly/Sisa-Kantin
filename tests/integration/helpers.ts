import { execSync } from 'node:child_process';

import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import type { Database } from '@/lib/database.types';

type LocalStack = { apiUrl: string; anonKey: string; serviceRoleKey: string };

let cached: LocalStack | null = null;

/** Reads URLs and keys of the LOCAL Supabase stack. Values are never logged. */
export function localStack(): LocalStack {
  if (cached) return cached;
  let raw: string;
  try {
    raw = execSync('npx supabase status -o json', {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
  } catch {
    throw new Error('Local Supabase is not running. Start it with `npx supabase start`.');
  }
  const status = JSON.parse(raw) as Record<string, string | undefined>;
  const apiUrl = status.API_URL;
  const anonKey = status.ANON_KEY;
  const serviceRoleKey = status.SERVICE_ROLE_KEY;
  if (!apiUrl || !anonKey || !serviceRoleKey) {
    throw new Error('Could not read local Supabase status.');
  }
  if (!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(apiUrl)) {
    throw new Error('Integration tests only run against a local Supabase stack.');
  }
  cached = { apiUrl, anonKey, serviceRoleKey };
  return cached;
}

export function anonClient(): SupabaseClient<Database> {
  const { apiUrl, anonKey } = localStack();
  return createClient<Database>(apiUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/** Service-role client for fixtures/cleanup only (bypasses RLS). Local stack only. */
export function adminClient(): SupabaseClient<Database> {
  const { apiUrl, serviceRoleKey } = localStack();
  return createClient<Database>(apiUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function signedInClient(
  email: string,
  password: string,
): Promise<SupabaseClient<Database>> {
  const client = anonClient();
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw new Error(`Sign-in failed for test user: ${error.code ?? 'unknown'}`);
  return client;
}

export const DEMO_PASSWORD = 'DemoPass123!';

export function uniqueEmail(prefix: string): string {
  return `${prefix}.${Date.now()}.${Math.floor(Math.random() * 1e6)}@itest.test`;
}
