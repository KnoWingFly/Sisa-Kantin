# Demo script and accounts (local)

Reset the local demo data first (offers expire 20 minutes to 4 hours after a reset; the stack must be running):

```bash
npm run demo:reset
```

Optional real food photos: put files named after the menu items in `supabase/seed-images/` (see the README
there) and run `npm run seed:photos`. Without photos every item shows a placeholder tile with a category icon.
Simulated data is flagged `is_simulated` and shows the "Data simulasi" badge. Nothing is downloaded.

## Local accounts (seed only; password for all: `DemoPass123!`)

| Role | Login field | Notes |
| --- | --- | --- |
| Admin | `admin@demo.test` | display name "Admin UMN" |
| Canteen | `kantin-a` | Kantin A, active |
| Canteen | `kantin-b` | Kantin B, active |
| Canteen | `kantin-c` | Kantin C, active |
| Canteen | `kantin-d` | Kantin D, inactive: sign-in shows "Akun kantin dinonaktifkan" |
| Student | `student1@demo.test` | "Mahasiswa Demo" with picked-up orders (impact numbers) |
| Student | `student2@demo.test` | second student (used by the tests) |

Canteen staff type the ID login (no "@"); the app appends the internal domain. Use two browser windows: the
canteen at phone width, the student at phone width in another window, the admin on a desktop width.

## Flow 1: admin manages canteens (2 min)

1. Sign in as `admin@demo.test`. **Dasbor**: switch Mingguan / Bulanan / Semua; the bars and "Perlu perhatian"
   (Kantin D is inactive) come from the database.
2. **Kantin** > **+ Tambah kantin**: name, location, ID login (a taken one shows "ID login sudah dipakai"),
   "Buat otomatis" for the password, Switch Aktif. After **Buat kantin dan akun** the "Akun siap" dialog shows the
   ID login and password once: copy them.
3. Open the new canteen (**Lihat**): tabs Ringkasan, Akun, Riwayat perubahan. **Ubah** edits name and location.
4. **Akun** tab > **Reset kata sandi**: the old password stops working at once; the new one is shown once.
5. **Nonaktifkan** on Kantin A: the dialog lists the real counts (active offers closed, reserved orders
   cancelled). Afterwards the canteen cannot sign in and students no longer see it. **Aktifkan kembali** restores the
   login only; closed offers stay closed.

## Flow 2: the rescue loop (3 min)

1. Canteen (`kantin-a`): **Catatan** (Catat produksi): enter Dibuat/Terjual for a menu item, **Simpan catatan**.
2. **Menu** > **Ubah** an item: drop a photo, tap **Isi dari foto** (the draft fills name, description and
   category; edit anything), pick a category chip (or **+ Tambah kategori**), set **Tahan sampai (jam)**,
   **Simpan menu**. Nothing is saved until Simpan, and price, shelf life and Aktif are never touched by the draft.
3. **Beranda** > **Buat penawaran**: pick the item, set portions, a discount chip (30/40/50%; "Rekomendasi" marks
   the predicted one), check **Dimasak pukul** and the computed **Habiskan sebelum**, a pickup deadline (it cannot
   pass "Habiskan sebelum"), **Tayangkan penawaran**.
4. Student (`student1@demo.test`): **Beranda** shows the offer live; open it, pick a quantity, **Pesan sekarang**;
   **Pesanan** shows the pickup code in two groups of four with its QR, and the "Habiskan sebelum" chip.
   The canteen's bell now shows "Pesanan baru".
5. Canteen: **Kode**: type the code (or, on a phone build, **Pindai QR** and point it at the student's QR: it only
   fills the code and previews), **Cek kode** (preview), **Tandai sudah diserahkan**. The row appears under
   **Riwayat** (Hari ini / 7 hari); the student's bell shows "Pesanan sudah diambil".
6. Student **Dampak** and the admin **Dasbor** numbers rise.
7. Canteen **Prediksi** (Prediksi besok): statistical estimate (no AI) with the caption "Rata-rata meleset
   sekitar X porsi (berdasarkan N catatan)" from the simulated history; **Pakai saran diskon** opens Buat penawaran
   prefilled.

## Flow 3: follow-up 2 features (3 min)

1. Penawaran edit: canteen **Penawaran** tab > **Aktif** > **Ubah** on an offer a student reserved: change the price or
   the pickup time, **Simpan perubahan**. The student's bell shows "Penawaran diubah" (rendered in the student's
   current language; switch Bahasa to see it change).
2. Penawaran cancel/delete: **Batalkan** on an offer with orders: the dialog states how many reserved students
   will be told; afterwards it moves to **Riwayat** as "Dibatalkan" and the students see "Pesanan dibatalkan kantin".
   An offer that never had an order shows **Hapus** instead and disappears completely.
3. Menu delete: **Menu** > the trash icon on an item. While an active offer uses it the dialog says "Tutup penawaran
   yang masih aktif dulu"; after cancelling that offer the delete works and the item leaves the menu, Catatan,
   Prediksi and the Buat penawaran picker (past offers and orders stay).
4. QR scan: on an Android/iOS development build (not web), **Kode** > **Pindai QR**, allow the camera, scan the
   student's ticket. Deny the permission once to see the message; manual entry keeps working.
5. Notifications: the reminder fires 15 minutes before a reserved order's deadline (pg_cron every 5 minutes).
   **Tandai semua dibaca** clears the badge.
6. Bulk offers: after saving **Catatan** with leftovers, tap **Buat penawaran dari sisa**: one row per item with
   leftover (portions prefilled, editable), set a price chip and a pickup time per row, **Tayangkan n**. All go
   live together; if one row is invalid, none is published and the message names that item.
7. Menu photo on a phone build: **Tambah menu** > **Ambil foto dengan kamera**. Prices show dot grouping
   ("20.000") while typing.
8. Admin **Penjualan**: switch 7 hari / 30 hari / Semua, tap a canteen row to filter the top menus, and see the
   **Menu paling disukai** card on **Dasbor**. Only picked-up orders count (the page says so). All names and
   numbers come from the UMN seed data in the database, nothing is hardcoded in the app; simulated rows stay
   flagged "Data simulasi".

## Flow 4: search, Semua menu and favorites (2 min)

1. Student (`student1@demo.test`) **Beranda**: type "nasi" in **Cari kantin atau menu**. The list switches to
   **Hasil pencarian**: canteens with an open offer first, each showing "Menu: Nasi ..." when the match came from
   its menus. The 52 "Kantin Simulasi" canteens carry the "Data simulasi" badge; scroll to load the next 20.
2. Open **Kantin B** (or another canteen), switch to **Semua menu**, pick a category chip. Rows with an offer say
   "Ada penawaran: Rp X · sisa N porsi" and open it; tap a row with "Belum ada penawaran" to see the detail sheet.
3. Tap the heart on a menu without an offer (e.g. Kantin B's Bakso Urat). Go back: the typed search is still there;
   the **Favorit** chip now limits the list to canteens with a bookmarked menu.
4. Sign in as that canteen (`kantin-b`) in another browser and publish a penawaran for that menu (**Buat penawaran**).
5. Student: the bell shows "Menu favoritmu tersedia" with "Bakso Urat di Kantin B · Rp X"; tapping it opens the
   offer (or the canteen when the offer has closed).
6. **Akun** > **Favorit** ("1 menu"): the menu now shows its offer line; the heart removes it.

## Everyone: Akun

Bahasa (Indonesia / English), Tema (Sistem / Terang / Gelap), **Ubah kata sandi** (minimum 10 characters),
**Keluar**. There is no forgot-password flow: an admin resets a canteen's password; students can change their own.
