import { expect, test, type Browser, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

// Seeded local accounts (supabase/seed.sql); the DB is reset in global-setup.
const PASSWORD = 'DemoPass123!';
const CANTEEN = 'canteen.a@demo.test';
const STUDENT = 'student1@demo.test';
// "Nasi Goreng Spesial" (Rp 16.000) in Kantin Demo A has no seeded offer.
const ITEM = 'a1000000-0000-4000-8000-000000000002';
const TITLE = 'Nasi Goreng E2E';
// Playwright runs from the project root (playwright.config.ts).
const PHOTO = resolve('tests/e2e/fixtures/food.png');

async function signIn(browser: Browser, email: string, home: RegExp): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await page.goto('/sign-in');
  await page.getByTestId('sign-in-email').fill(email);
  await page.getByTestId('sign-in-password').fill(PASSWORD);
  await page.getByTestId('sign-in-submit').click();
  await expect(page).toHaveURL(home);
  return page;
}

test('rescue flow: log, offer with photo, reserve, confirm code, impact rises', async ({
  browser,
}) => {
  const canteen = await signIn(browser, CANTEEN, /\/canteen$/);
  const student = await signIn(browser, STUDENT, /\/student$/);

  // Before: the student has no impact yet.
  await student.goto('/student/impact');
  await expect(student.getByText('Belum ada dampak')).toBeVisible();

  // 1. Canteen logs today's production and sales (leftover is computed).
  await canteen.goto('/canteen/log');
  await canteen.getByTestId(`log-produced-${ITEM}`).fill('20');
  await canteen.getByTestId(`log-sold-${ITEM}`).fill('14');
  await expect(canteen.getByTestId(`log-leftover-${ITEM}`)).toContainText('6');
  await canteen.getByTestId('log-save').click();
  await expect(canteen.getByTestId('log-saved')).toBeVisible();

  // 2. Canteen creates an offer with a photo dropped into the upload zone.
  await canteen.goto('/canteen/listing/new');
  await canteen.getByTestId(`listing-item-${ITEM}`).click();
  // Quantity is prefilled from today's leftover.
  await expect(canteen.getByTestId('listing-quantity')).toHaveValue('6');
  await canteen.getByTestId('listing-price').fill('9000');
  await canteen.getByTestId('listing-deadline-60').click();
  await canteen.getByLabel('Judul (opsional)').fill(TITLE);
  // A real drag-and-drop: the file is dropped on the zone (not set on the hidden input).
  const bytes = readFileSync(PHOTO).toString('base64');
  const dataTransfer = await canteen.evaluateHandle((b64) => {
    const raw = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const transfer = new DataTransfer();
    transfer.items.add(new File([raw], 'food.png', { type: 'image/png' }));
    return transfer;
  }, bytes);
  const zone = canteen.getByTestId('photo-dropzone');
  await zone.dispatchEvent('dragover', { dataTransfer });
  await zone.dispatchEvent('drop', { dataTransfer });
  await expect(canteen.getByTestId('photo-preview')).toBeVisible();
  await canteen.getByTestId('listing-submit').click();
  await expect(canteen).toHaveURL(/\/canteen$/);

  // 3. The student finds the offer, reserves 2 portions and gets a code.
  await student.goto('/student');
  await student.getByText(TITLE).click();
  await expect(student).toHaveURL(/\/student\/listing\//);
  await student.getByLabel('Tambah porsi').click();
  await student.getByTestId('reserve-submit').click();
  await expect(student.getByTestId('reserve-success')).toBeVisible();
  await student.goto('/student/orders');
  const code = (await student.getByTestId('pickup-code').first().innerText()).trim();
  expect(code).toMatch(/^[A-HJ-NP-Z2-9]{4} [A-HJ-NP-Z2-9]{4}$/);

  // 4. The cashier types the code (lowercase, as people do) and sees the amount due.
  await canteen.goto('/canteen/confirm');
  await canteen.getByTestId('confirm-input').fill(code.toLowerCase());
  await canteen.getByTestId('confirm-submit').click();
  await expect(canteen.getByTestId('confirm-success')).toBeVisible();
  await expect(canteen.getByTestId('confirm-due')).toContainText('Rp 18.000');

  // 5. The student's impact rises: 2 portions, 2 × (16.000 − 9.000) saved.
  await student.goto('/student/impact');
  await expect(student.getByTestId('impact-portions')).toContainText('2');
  await expect(student.getByTestId('impact-rupiah')).toContainText('Rp 14.000');
  await expect(student.getByTestId('impact-orders')).toContainText('1');
});
