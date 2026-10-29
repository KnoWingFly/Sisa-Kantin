import { defineConfig, devices } from '@playwright/test';

// `npm run shots`: screenshots of every route per role at 390x844 and 1280x800 in light and
// dark, written to design-shots/ for design review (DESIGN.md section 15). Uses the same local
// stack, DB reset and seeded accounts as the E2E test. The build enables the dev gallery route.
const PORT = 4176;

export default defineConfig({
  testDir: 'tests/shots',
  testMatch: '**/*.spec.ts',
  globalSetup: './tests/e2e/global-setup.ts',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  forbidOnly: true,
  timeout: 300_000,
  expect: { timeout: 15_000 },
  reporter: [['list']],
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    locale: 'id-ID',
    timezoneId: 'Asia/Jakarta',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'node scripts/e2e-prepare.mjs dist-shots && node scripts/serve-dist.mjs dist-shots',
    url: `http://127.0.0.1:${PORT}`,
    env: { PORT: String(PORT), EXPO_PUBLIC_DEV_GALLERY: '1' },
    timeout: 300_000,
    reuseExistingServer: false,
    stdout: 'ignore',
  },
});
