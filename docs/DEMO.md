# Demo script (3 to 4 minutes)

Follows SPEC §11. Before the demo, reset the local demo data (offers expire 20 min to 4 h after
a reset):

```bash
npm run demo:reset
```

Optional: put real food photos in `supabase/seed-images/` (see the README there), then run:

```bash
npm run seed:photos
```

Without photos every item shows a coloured placeholder with a category icon. Seeded data is
marked **Data simulasi**.

Use two browser windows side by side: the canteen (`canteen.a@demo.test`) on a laptop width, the
student (`student1@demo.test`) at phone width (e.g. 390 px in the browser's device toolbar).
Password: `DemoPass123!`.

## 1. The new look (20 s)

- Sign in as the canteen. Point out the sidebar on desktop and the tab bar on phones.
- In **Setelan**, switch between Light and Dark, and between Bahasa Indonesia and English. The
  choice is remembered.

## 2. Log today's production (30 s)

- **Catatan**: for "Nasi Goreng Spesial" use the − / + buttons or type "Dibuat" 20 and "Terjual" 14.
  "Sisa" shows 6 as you type.
- The bar at the bottom counts unsaved rows. Press **Simpan catatan**.

## 3. A photo on the menu item, with the AI draft (50 s)

- **Menu**: thumbnails lead each row. **Ubah** on "Nasi Goreng Spesial".
- Drag a food photo onto the drop zone (or click to choose a file).
- Press **Isi dari foto (AI)**. This needs an OpenRouter key: for the local stack in
  `supabase/functions/.env`, for the hosted project as a function secret (docs/SETUP.md §5c).
  - name, category and description are filled in as a draft;
  - point out the note that the AI can be wrong and does not judge food safety;
  - edit a word, then **Simpan perubahan**: nothing is saved before that.
- Without the AI key, or offline: a short error, and the form still saves by hand.

## 4. Create the offer, with no upload (30 s)

- **Dasbor** → **Buat penawaran** → pick "Nasi Goreng Spesial":
  - its photo shows, with "Foto diambil dari menu ini.";
  - the description is prefilled from the menu item (the one saved in step 3; seeded items have
    none, so the field stays empty until a description is saved);
  - portions are prefilled from today's leftover (6).
- Type a discount price of 9000: the live preview shows **Hemat 43%**. Tap "1 jam lagi" →
  **Terbitkan penawaran**.

## 5. The student reserves (40 s)

- **Beranda**:
  - the hero card shows what the student has rescued;
  - the offer appears within seconds as a photo card with a "-43%" badge, a countdown and "Sisa 6";
  - a countdown under 30 minutes turns orange.
- Open it, use the bottom bar to choose 2 portions → **Pesan**. The bar turns into the pickup ticket
  with a large code. The canteen dashboard's stock drops live.
- **Pesanan**: a ticket card with the code, Copy, and the countdown.

## 6. Confirm the pickup (30 s)

- Canteen **Kode**: type the code in lowercase with a space. The success card shows
  **Total bayar: Rp 18.000**.
- Student **Dampak**: the numbers count up to 2 portions and Rp 14.000 saved.

## 7. Tomorrow's prediction (20 s)

- **Dasbor** → **Prediksi besok**: cards with bars for suggested production and expected leftover,
  the suggested discount, and the **Data simulasi** badge.
- "Pakai saran diskon di penawaran" prefills a new offer.

## If something goes wrong

- Home is empty: the seeded offers expired. Run `npm run demo:reset` again.
- Edge Function errors (HTTP 503) locally: restart the stack (docs/SETUP.md §0).
