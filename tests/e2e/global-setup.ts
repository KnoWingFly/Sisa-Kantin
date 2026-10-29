import { execFileSync } from 'node:child_process';

/**
 * Makes every run start from the same data: resets the LOCAL database to the
 * migrations + seed (demo accounts, menus, simulated logs). Refuses to run unless
 * `supabase status` points at the local stack.
 */
export default function globalSetup(): void {
  const status = JSON.parse(
    execFileSync('npx', ['supabase', 'status', '-o', 'json'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }),
  ) as { API_URL?: string };
  if (!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(status.API_URL ?? '')) {
    throw new Error('E2E only runs against the local Supabase stack (npx supabase start).');
  }
  execFileSync('npx', ['supabase', 'db', 'reset'], { stdio: 'ignore' });
}
