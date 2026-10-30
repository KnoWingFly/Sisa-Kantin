import { mkdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

import { LISTING_DETAIL, SHOT_ROLES, SHOT_SIZES, SHOT_THEMES, type ShotRole } from './routes';

const PASSWORD = 'DemoPass123!';
const OUT = 'design-shots';
/** Tallest capture; longer pages are cut here. */
const MAX_HEIGHT = 6000;

function slug(route: string): string {
  return route.replace(/^\//, '').replace(/[^a-z0-9]+/gi, '-');
}

async function signIn(page: Page, email: string, home: RegExp) {
  await page.goto('/sign-in');
  await page.getByTestId('sign-in-email').fill(email);
  await page.getByTestId('sign-in-password').fill(PASSWORD);
  await page.getByTestId('sign-in-submit').click();
  await expect(page).toHaveURL(home);
}

/** Waits until the screen rendered (a heading) and finished loading; a blank page fails. */
async function settle(page: Page) {
  await expect(page.getByRole('heading').first()).toBeVisible();
  await expect(page.getByRole('progressbar')).toHaveCount(0);
  await page.waitForTimeout(600);
}

/**
 * React Native Web scrolls inside its own ScrollView, so Playwright's fullPage sees only one
 * screen. Grow the viewport to the tallest scroll content, capture, then restore the size.
 */
async function capture(page: Page, path: string, size: { width: number; height: number }) {
  const extra = await page.evaluate(() => {
    let most = 0;
    for (const el of Array.from(document.querySelectorAll<HTMLElement>('*'))) {
      const style = getComputedStyle(el);
      if (/(auto|scroll)/.test(style.overflowY) && el.scrollHeight > el.clientHeight) {
        most = Math.max(most, el.scrollHeight - el.clientHeight);
      }
    }
    return most;
  });
  const height = Math.min(size.height + extra, MAX_HEIGHT);
  if (height > size.height) {
    await page.setViewportSize({ width: size.width, height });
    await page.waitForTimeout(300);
  }
  await page.screenshot({ path });
  if (height > size.height) await page.setViewportSize(size);
}

async function openRoute(page: Page, route: string, theme: string) {
  if (route === LISTING_DETAIL) {
    await page.goto('/student');
    await page.locator('[data-testid^="listing-card-"]').first().click();
    await expect(page).toHaveURL(/\/student\/listing\//);
  } else if (route === '/dev/gallery') {
    await page.goto(`/dev/gallery?theme=${theme}`);
  } else {
    await page.goto(route);
  }
}

async function shootRole(
  page: Page,
  role: ShotRole,
  theme: string,
  size: { name: string; width: number; height: number },
  language: 'id' | 'en',
) {
  const dir = `${OUT}/${role.name}`;
  mkdirSync(dir, { recursive: true });
  await page.emulateMedia({ colorScheme: theme as 'light' | 'dark', reducedMotion: 'reduce' });
  await page.addInitScript(
    ([themeValue, lang]) => {
      window.localStorage.setItem('app.theme', themeValue);
      window.localStorage.setItem('app.language', lang);
    },
    [theme, language] as const,
  );
  await page.setViewportSize({ width: size.width, height: size.height });
  if (role.email && role.home) {
    await signIn(page, role.email, role.home);
    // A signed-in profile's language wins over the device; switch it for the English pass.
    if (language === 'en') {
      await page.goto(role.routes.find((r) => r.endsWith('/settings')) ?? '/');
      await page.getByTestId('language-en').first().click();
    }
  }
  const suffix = language === 'en' ? '-en' : '';
  for (const route of role.routes) {
    await openRoute(page, route, theme);
    await settle(page);
    await capture(page, `${dir}/${slug(route)}-${theme}-${size.name}${suffix}.png`, size);
  }
}

for (const role of SHOT_ROLES) {
  for (const theme of SHOT_THEMES) {
    for (const size of SHOT_SIZES) {
      test(`${role.name} ${theme} ${size.name}`, async ({ page }) => {
        await shootRole(page, role, theme, size, 'id');
      });
    }
  }
  // English pass (light theme) for long-string and layout checks.
  for (const size of SHOT_SIZES) {
    test(`${role.name} light ${size.name} en`, async ({ page }) => {
      await shootRole(page, role, 'light', size, 'en');
    });
  }
}

// Keyboard focus must be visible and never clipped (DESIGN.md section 8): tab to the Menu
// nav item, the place where the old UI clipped the ring.
for (const size of SHOT_SIZES) {
  test(`focus ring on the Menu tab ${size.name}`, async ({ page }) => {
    mkdirSync(`${OUT}/focus`, { recursive: true });
    await page.setViewportSize({ width: size.width, height: size.height });
    await signIn(page, 'kantin-a@canteen.test', /\/canteen$/);
    await settle(page);
    const menuTab = page.getByTestId('tab-menu');
    let focused = false;
    for (let i = 0; i < 80 && !focused; i += 1) {
      await page.keyboard.press('Tab');
      focused = await menuTab.evaluate((el) => el === document.activeElement);
    }
    expect(focused, 'Menu tab never received keyboard focus').toBe(true);
    const outline = await menuTab.evaluate((el) => getComputedStyle(el).outlineStyle);
    expect(outline).toBe('solid');
    await page.screenshot({ path: `${OUT}/focus/menu-tab-${size.name}.png` });
  });
}
