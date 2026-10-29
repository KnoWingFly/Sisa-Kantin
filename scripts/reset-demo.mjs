// Resets the LOCAL demo data: migrations + supabase/seed.sql (demo accounts,
// menus, 28 days of simulated logs, fresh offers with deadlines from now).
// Run before a demo or a UAT session:  npm run demo:reset
// Never touches a hosted project (the seed has a published demo password).
import { execFileSync } from 'node:child_process';

function status() {
  try {
    return JSON.parse(
      execFileSync('npx', ['supabase', 'status', '-o', 'json'], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      }),
    );
  } catch {
    throw new Error('Local Supabase is not running. Start it with: npx supabase start');
  }
}

const url = status().API_URL ?? '';
if (!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(url)) {
  throw new Error('demo:reset only runs against the local stack.');
}

console.log('Resetting the local database (migrations + demo seed)…');
execFileSync('npx', ['supabase', 'db', 'reset'], { stdio: 'inherit' });

console.log(`
Demo data is ready. Accounts (password DemoPass123!):
  student1@demo.test, student2@demo.test       students
  canteen.a@demo.test (Kantin Demo A)          canteen staff
  canteen.b@demo.test (Kantin Demo B)          canteen staff
  admin@demo.test                              admin
Seeded offers expire 20 min to 4 h from now; run this again if Home is empty.`);
