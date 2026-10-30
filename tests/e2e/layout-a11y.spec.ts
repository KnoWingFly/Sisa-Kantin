import { expect, test, type Page } from '@playwright/test';

// Visits every screen per role at phone and desktop width and checks what can be
// checked mechanically: no sideways scrolling, every control has a name, touch
// targets are at least 44 × 44 px, and the content width is capped on desktop.
const PASSWORD = 'DemoPass123!';
const MIN_TARGET = 44;
/** Opened by tapping the first offer on Home (ids differ per seed). */
const LISTING_DETAIL = 'listing-detail';
const MAX_CONTENT_WIDTH = 1120; // layout.maxContentWidth in src/theme

const ROLES = [
  { email: null, home: null, routes: ['/sign-in', '/sign-up', '/no-such-page'] },
  {
    email: 'student1@demo.test',
    home: /\/student$/,
    routes: ['/student', LISTING_DETAIL, '/student/orders', '/student/impact', '/student/settings'],
  },
  {
    email: 'kantin-a@canteen.test',
    home: /\/canteen$/,
    routes: [
      '/canteen',
      '/canteen/log',
      '/canteen/menu',
      '/canteen/confirm',
      '/canteen/settings',
      '/canteen/listing/new',
      '/canteen/predictions',
    ],
  },
  { email: 'admin@demo.test', home: /\/admin$/, routes: ['/admin', '/admin/settings'] },
] as const;

const WIDTHS = [
  { name: 'phone', width: 375, height: 812 },
  { name: 'desktop', width: 1280, height: 900 },
] as const;

type Problem = { kind: string; detail: string };

async function audit(page: Page): Promise<Problem[]> {
  return page.evaluate((minTarget) => {
    const problems: { kind: string; detail: string }[] = [];
    const doc = document.documentElement;
    if (doc.scrollWidth > window.innerWidth + 1) {
      problems.push({ kind: 'overflow', detail: `${doc.scrollWidth} > ${window.innerWidth}` });
    }
    const visible = (el: Element) => {
      const r = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      return r.width > 0 && r.height > 0 && style.visibility !== 'hidden';
    };
    const controls = document.querySelectorAll(
      'button, [role="button"], a, [role="link"], input, textarea, select, [role="tab"], [role="radio"], [role="checkbox"], [role="switch"], [tabindex="0"]',
    );
    for (const el of Array.from(controls)) {
      if (!visible(el)) continue;
      if ((el as HTMLInputElement).type === 'file') continue;
      const labelledBy = el.getAttribute('aria-labelledby');
      const labelText = labelledBy
        ? labelledBy
            .split(' ')
            .map((id) => document.getElementById(id)?.textContent ?? '')
            .join(' ')
        : '';
      const id = el.getAttribute('id');
      const forLabel = id ? (document.querySelector(`label[for="${id}"]`)?.textContent ?? '') : '';
      const name = (
        el.getAttribute('aria-label') ??
        (labelText || forLabel || el.textContent || el.getAttribute('placeholder') || '')
      ).trim();
      const tag = `${el.tagName.toLowerCase()}${el.getAttribute('data-testid') ? `#${el.getAttribute('data-testid')}` : ''}`;
      if (!name) problems.push({ kind: 'unnamed', detail: tag });
      const r = el.getBoundingClientRect();
      const isTextField = ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName);
      if (!isTextField && (r.width < minTarget || r.height < minTarget)) {
        problems.push({
          kind: 'small-target',
          detail: `${tag} "${name.slice(0, 30)}" ${Math.round(r.width)}×${Math.round(r.height)}`,
        });
      }
    }
    return problems;
  }, MIN_TARGET);
}

for (const role of ROLES) {
  test.describe(`${role.email ?? 'signed out'}`, () => {
    for (const size of WIDTHS) {
      test(`screens at ${size.name} width`, async ({ page }) => {
        await page.setViewportSize({ width: size.width, height: size.height });
        if (role.email && role.home) {
          await page.goto('/sign-in');
          await page.getByTestId('sign-in-email').fill(role.email);
          await page.getByTestId('sign-in-password').fill(PASSWORD);
          await page.getByTestId('sign-in-submit').click();
          await expect(page).toHaveURL(role.home);
        }
        const found: string[] = [];
        if (role.email) {
          // DESIGN.md section 8: a left sidebar at 1024px and up, a bottom tab bar below.
          await expect(page.getByTestId('tab-settings')).toBeVisible();
          const nav = await page.getByTestId('tab-settings').boundingBox();
          const sidebar = size.width >= 1024;
          const ok = nav
            ? sidebar
              ? nav.x < 240 && nav.y < size.height - 100
              : nav.y > size.height - 100
            : false;
          if (!ok) found.push(`navigation is not a ${sidebar ? 'sidebar' : 'bottom tab bar'}`);
        }
        for (const route of role.routes) {
          if (route === LISTING_DETAIL) {
            await page.goto('/student');
            await page.locator('[data-testid^="listing-card-"]').first().click();
            await expect(page).toHaveURL(/\/student\/listing\//);
          } else {
            await page.goto(route);
          }
          // Wait until the screen has rendered and finished loading its data.
          await expect(page.getByRole('heading').first()).toBeVisible();
          await expect(page.getByRole('progressbar')).toHaveCount(0);
          const controls = await page
            .locator('button, [role="button"], a, [role="link"], [role="tab"], input')
            .count();
          expect(controls, `${route} rendered no controls`).toBeGreaterThan(0);
          if (size.width > MAX_CONTENT_WIDTH) {
            // Content is centred in a column of at most layout.maxContentWidth.
            const box = await page.getByRole('heading').first().boundingBox();
            const margin = (size.width - MAX_CONTENT_WIDTH) / 2;
            if (!box || box.x < margin - 1) {
              found.push(
                `${route} wide: content starts at ${box?.x ?? '?'} (expected >= ${margin})`,
              );
            }
          }
          for (const problem of await audit(page)) {
            found.push(`${route} ${problem.kind}: ${problem.detail}`);
          }
        }
        expect(found, found.join('\n')).toEqual([]);
      });
    }
  });
}

test('signing in works with the keyboard alone, with a visible focus ring', async ({ page }) => {
  await page.goto('/sign-in');
  await expect(page.getByTestId('sign-in-email')).toBeVisible();
  // Tab from the top of the page until the e-mail field has focus.
  for (let i = 0; i < 10; i += 1) {
    await page.keyboard.press('Tab');
    if (await page.getByTestId('sign-in-email').evaluate((el) => el === document.activeElement)) {
      break;
    }
  }
  await expect(page.getByTestId('sign-in-email')).toBeFocused();
  const ring = await page
    .getByTestId('sign-in-email')
    .evaluate((el) => parseFloat(getComputedStyle(el).outlineWidth));
  expect(ring).toBeGreaterThanOrEqual(2);
  await page.keyboard.type('student1@demo.test');
  await page.keyboard.press('Tab');
  await expect(page.getByTestId('sign-in-password')).toBeFocused();
  await page.keyboard.type(PASSWORD);
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/student$/);
  // Buttons get the same ring when reached by keyboard.
  await page.keyboard.press('Tab');
  const focused = await page.evaluate(() => {
    const el = document.activeElement;
    return el ? parseFloat(getComputedStyle(el).outlineWidth) : 0;
  });
  expect(focused).toBeGreaterThanOrEqual(2);
});
