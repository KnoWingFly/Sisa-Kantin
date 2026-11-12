import { expect, test, type Browser, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

// Seeded local accounts (supabase/seed.sql); the DB is reset in global-setup.
const PASSWORD = 'DemoPass123!';
const CANTEEN = 'kantin-a@canteen.test';
const STUDENT = 'student1@demo.test';
// "Nasi Goreng Spesial" (Rp 16.000) in Kantin A has no seeded offer.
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

test('rescue flow: log, menu photo, offer, reserve, confirm code, impact rises', async ({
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

  // 2. The photo belongs to the menu item: edit it, drop a photo, save (no AI key locally).
  await canteen.goto('/canteen/menu');
  await canteen.getByTestId(`menu-edit-${ITEM}`).click();
  await expect(canteen.getByTestId('menu-form')).toBeVisible();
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
  await canteen.getByTestId('menu-save').click();
  await expect(canteen.getByTestId('menu-form')).toBeHidden();
  // The list now shows the item's photo (signed URL loaded), not the no-photo placeholder.
  await canteen.waitForLoadState('networkidle');
  await expect(canteen.getByRole('img', { name: 'Nasi Goreng Spesial' }).first()).toBeVisible();
  await expect(canteen.getByTestId(`menu-thumb-${ITEM}-placeholder`)).toHaveCount(0);

  // 3. Canteen creates an offer from that item: no upload here, the menu photo is used.
  await canteen.goto('/canteen/listing/new');
  await canteen.getByTestId(`listing-item-${ITEM}`).click();
  await expect(canteen.getByTestId('photo-dropzone')).toHaveCount(0);
  await expect(canteen.getByTestId('listing-selected')).toContainText(
    'Foto diambil dari menu ini.',
  );
  // Quantity is prefilled from today's leftover.
  await expect(canteen.getByTestId('listing-quantity')).toHaveValue('6');
  await canteen.getByTestId('listing-price').fill('9000');
  await expect(canteen.getByTestId('listing-price-preview')).toContainText('Hemat 43%');
  await canteen.getByTestId('listing-deadline-60').click();
  await canteen.getByLabel('Judul (opsional)').fill(TITLE);
  await canteen.getByTestId('listing-submit').click();
  await expect(canteen).toHaveURL(/\/canteen$/);

  // 4. The student finds the offer (with the menu photo), reserves 2 portions and gets a code.
  await student.goto('/student');
  await student.getByText(TITLE).click();
  await expect(student).toHaveURL(/\/student\/listing\//);
  // The listing shows the menu photo (signed URL loaded), not the no-photo placeholder.
  await student.waitForLoadState('networkidle');
  await expect(student.getByRole('img', { name: `Foto ${TITLE}` }).first()).toBeVisible();
  await expect(student.getByTestId('detail-photo')).toBeVisible();
  await expect(student.getByTestId('detail-photo-placeholder')).toHaveCount(0);
  await student.getByLabel('Tambah porsi').click();
  await student.getByTestId('reserve-submit').click();
  await student.getByTestId('reserve-confirm').click();
  await expect(student.getByTestId('reserve-success')).toBeVisible();
  await student.goto('/student/orders');
  const code = (await student.getByTestId('pickup-code').first().innerText()).trim();
  expect(code).toMatch(/^[A-HJ-NP-Z2-9]{4} [A-HJ-NP-Z2-9]{4}$/);

  // 5. The cashier types the code (lowercase, as people do) and sees the amount due.
  await canteen.goto('/canteen/confirm');
  await canteen.getByTestId('confirm-input').fill(code.toLowerCase());
  await canteen.getByTestId('confirm-submit').click();
  await expect(canteen.getByTestId('confirm-success')).toBeVisible();
  await expect(canteen.getByTestId('confirm-due')).toContainText('Rp 18.000');

  // 6. The student's impact rises: 2 portions, 2 × (16.000 − 9.000) saved.
  await student.goto('/student/impact');
  await expect(student.getByTestId('impact-portions')).toContainText('2');
  await expect(student.getByTestId('impact-rupiah')).toContainText('Rp 14.000');
  await expect(student.getByTestId('impact-orders')).toContainText('1');
});
