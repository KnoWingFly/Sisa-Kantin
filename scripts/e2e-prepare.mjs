// Builds the static web app against the LOCAL Supabase stack for the E2E test
// (into dist-e2e/, or the directory given as the first argument, so the normal
// dist/ keeps the project's own settings).
// Local only: reads the URL and the public anon key from `supabase status`.
import { execFileSync } from 'node:child_process';

function localStack() {
  const raw = execFileSync('npx', ['supabase', 'status', '-o', 'json'], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  });
  const status = JSON.parse(raw);
  if (!status.API_URL || !status.ANON_KEY) {
    throw new Error('Local Supabase is not running. Start it with: npx supabase start');
  }
  return { url: status.API_URL, anonKey: status.ANON_KEY };
}

const { url, anonKey } = localStack();
if (!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(url)) {
  throw new Error('E2E must run against the local stack only');
}
const outputDir = process.argv[2] ?? 'dist-e2e';
// Only the local-stack build folders: never the deployable dist/ or a path outside the repo.
if (!/^dist-(e2e|shots)$/.test(outputDir)) {
  throw new Error(`Refusing output directory "${outputDir}" (allowed: dist-e2e, dist-shots)`);
}
execFileSync('npx', ['expo', 'export', '-p', 'web', '--output-dir', outputDir], {
  stdio: 'inherit',
  env: {
    ...process.env,
    EXPO_PUBLIC_SUPABASE_URL: url,
    EXPO_PUBLIC_SUPABASE_ANON_KEY: anonKey,
  },
});
