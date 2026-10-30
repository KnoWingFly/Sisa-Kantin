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
2. **Menu** > **Ubah** an item: drop a photo, **Isi otomatis dari foto** (needs the OpenRouter key, see SETUP),
   edit the draft, **Simpan menu**.
3. **Beranda** > **Buat penawaran**: pick the item, set portions, a discount chip (30/40/50%; "Rekomendasi" marks
   the predicted one), a pickup deadline, **Tayangkan penawaran**.
4. Student (`student1@demo.test`): **Beranda** shows the offer live; open it, pick a quantity, **Pesan sekarang**;
   **Pesanan** shows the pickup code in two groups of four.
5. Canteen: **Kode**: type the code, **Cek kode** (preview), **Tandai sudah diserahkan**.
6. Student **Dampak** and the admin **Dasbor** numbers rise.
7. Canteen **Prediksi** (Prediksi besok): suggested production and discount from the simulated history;
   **Pakai saran diskon** opens Buat penawaran prefilled.

## Everyone: Akun

Bahasa (Indonesia / English), Tema (Sistem / Terang / Gelap), **Ubah kata sandi** (minimum 10 characters),
**Keluar**. There is no forgot-password flow: an admin resets a canteen's password; students can change their own.
