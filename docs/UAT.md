# User acceptance test (UAT): Sisa Makanan Kantin UMN

Scripted checks for canteen staff, students and the admin. Each tester runs the cases for their role on a
phone (or a narrow browser window) and marks **Pass / Fail**. Any "Fail" or "Unclear" goes in the
feedback form at the end. The app is in Indonesian by default; the button names below are the ones on screen.

## Before the session (facilitator)

1. Start the local stack and reset the demo data:
   ```bash
   npx supabase start
   ```
   ```bash
   npm run demo:reset
   ```
   (Seeded offers expire 20 minutes to 4 hours after the reset. Run it again if Home is empty.)
2. Choose where testers work:
   - **Locally:** `npx expo start --web`, with `npm run demo:reset` (step 1). The password is `DemoPass123!`.
   - **On the deployed Vercel app:** run `supabase/demo/hosted-demo.sql` in the hosted project's SQL Editor
     (docs/SETUP.md §4b). The password is the one you set there. Run it again before each session to get
     fresh offers.
3. Hand out accounts (password as in step 2):

   | Role | Account |
   |---|---|
   | Student | `student1@demo.test`, `student2@demo.test` |
   | Canteen staff, Kantin Demo A | `kantin-a@canteen.test` |
   | Canteen staff, Kantin Demo B | `kantin-b@canteen.test` |
   | Admin | `admin@demo.test` |

4. Remind testers:
   - Items marked **Data simulasi** are demo data.
   - There is no real payment: students pay at the cashier.
   - The AI only drafts text and can be wrong.

Result columns: **P** = pass, **F** = fail, **?** = unclear. Write the case ID in the feedback for any F or ?.

## Students

| ID | Steps | Expected result | P / F / ? | Notes |
|---|---|---|---|---|
| S1 | Open the app → "Belum punya akun? Daftar" → make an account with your own name and e-mail. | You land on **Makanan tersedia** as a student. No role choice was offered. | | |
| S2 | On Home, tap the canteen chips ("Semua kantin", "Kantin Demo A", …). | The list filters to that canteen. Each card shows the price, the normal price crossed out, portions left and a live countdown. | | |
| S3 | Open an offer. | Detail shows the photo (if any), normal vs discount price, portions left and the deadline. | | |
| S4 | Press "+" until it stops, then reserve ("Pesan … porsi"). | At most 3 portions (or fewer if less stock). "Pesanan berhasil dibuat!" and an 8-character code in large text. | | |
| S5 | Tap "Lihat pesanan saya". | **Pesanan saya** lists the order with the code, its status and the pickup deadline. "Salin kode" copies it. | | |
| S6 | Reserve on 3 different offers, then try a 4th. | The 4th is refused: "Kamu sudah punya 3 pesanan aktif…". | | |
| S7 | Cancel one order ("Batalkan pesanan" → "Ya, batalkan"). | The status becomes "Dibatalkan". The offer's portions go back up by the same number. | | |
| S8 | Go to the cashier (a canteen tester) and show your code. After they confirm it, open **Dampak**. | The order shows "Sudah diambil". **Dampak** shows the portions, "Hemat dari harga normal" in Rupiah, and pickups. | | |
| S9 | Wait until an unpicked order's deadline passes (or ask the facilitator for an offer that ends soon). | Within about 90 seconds the order shows "Tidak diambil" and can no longer be picked up. | | |
| S10 | **Setelan** → "English" → reload the page. | The app is in English and stays English after reloading and after signing in again. | | |
| S11 | **In a browser** (phone or laptop): turn on airplane mode or disconnect Wi-Fi, then try to reserve. | A red banner says "Kamu sedang offline…". Reserving fails quickly with a connection message and does not hang. Reconnecting removes the banner. (The banner is web only.) | | |
| S12 | Phone screen reader (TalkBack/VoiceOver): move through Home and an offer. | Every button and card is read with a meaningful name (no "button, button"). | | |

## Canteen staff (Kantin Demo A)

| ID | Steps | Expected result | P / F / ? | Notes |
|---|---|---|---|---|
| C1 | Sign in as `kantin-a@canteen.test`. | **Dasbor kantin** with today's summary, incoming orders and active offers. | | |
| C2 | **Menu** → "Tambah menu": add a photo first (drag a file onto the box on a laptop, or tap to choose one), then name, normal price, category, description → "Tambah". Then "Ubah" it and switch "Aktif" off. | The item appears with its photo as a thumbnail (items without a photo show a coloured placeholder). Inactive items are hidden from the daily log and from new offers. A non-image or a file over 10 MB shows a translated error. | | |
| C3 | **Catatan**: fill "Dibuat" and "Terjual" for two items using only the keyboard (Enter moves to the next field) → "Simpan catatan". | "Sisa" is calculated as you type. Saving shows "… menu tersimpan.". If "Terjual" is greater than "Dibuat", an error stops the save. | | |
| C4 | **Dasbor** → "Buat penawaran". Pick an item you logged. | The number of portions is prefilled with today's leftover. | | |
| C5 | Check the item card (its menu photo, "Foto diambil dari menu ini.") and the description prefilled from the menu. Enter a discount price, tap a deadline ("1 jam lagi") → "Terbitkan penawaran". There is no photo upload on this screen. | A live "Hemat X%" preview appears under the price. The offer appears on the dashboard and on students' Home within seconds, with the menu photo. | | |
| C6 | Try a discount price ≥ the normal price. Then type a pickup time less than 10 minutes from now (e.g. the current time). | "Harga diskon harus di bawah harga normal (…)." and "Batas waktu ambil harus 10 menit sampai 24 jam dari sekarang." Nothing is published. (A clock time that has already passed today means that time **tomorrow**; check the preview line under the field.) | | |
| C7 | (Only if the AI key is configured.) **Menu** → "Ubah" an item with a photo (or add one) → "Isi dari foto (AI)". | Name, category and description are filled in and can be edited. A note says the AI can be wrong and does not judge food safety. Nothing is saved until you press "Simpan perubahan". | | |
| C8 | (AI not configured, or no internet.) In the menu form press "Isi dari foto (AI)". | A short error message. The form still works by hand and saves with the photo. | | |
| C9 | **Kode**: type a student's code in lowercase with a space → "Konfirmasi". | "Berhasil! Serahkan pesanannya." with "Total bayar: Rp …" (portions × discount price). | | |
| C10 | Confirm the same code again. | "Pesanan ini sudah diambil sebelumnya." | | |
| C11 | Type a made-up code, and (with B's staff) a code from Kantin Demo A. | "Kode tidak ditemukan untuk kantin ini." Never another canteen's order. | | |
| C12 | Switch the item from C2 back to "Aktif". Then **Dasbor** → "Prediksi besok". | Tomorrow's estimated leftover, suggested production and discount for each seeded item, marked **Data simulasi**. The new item, which has no logs, shows "Belum cukup data". | | |
| C13 | On a prediction, press "Pakai saran diskon di penawaran". | **Buat penawaran** opens with the item and the discounted price filled in. Nothing is published automatically. | | |

## Admin

| ID | Steps | Expected result | P / F / ? | Notes |
|---|---|---|---|---|
| A1 | Sign in as `admin@demo.test`. | **Dampak kampus** with campus totals and one row per canteen. | | |
| A2 | After S8 / C9, refresh. | The totals and Kantin Demo A's row rise by the picked-up portions and savings. | | |
| A3 | As a student, try to open `/admin` in the address bar. | You are sent back to your own area. Campus data is not shown. | | |

## Feedback form (one per tester)

```
Tester role:            student / canteen staff / admin
Device and browser:     e.g. Android 14, Chrome; laptop, Firefox
Language used:          Indonesian / English
Date and time:

Cases that failed or were unclear (ID, what you did, what happened, what you expected):
-

How easy was it to finish your main task?   1 (very hard) … 5 (very easy):
- Student: find and reserve food
- Canteen: log production and publish an offer
- Canteen: confirm a pickup code

Anything confusing in the wording (quote the text):
-

Did anything feel slow (more than ~3 s)? Where?
-

Would you use this at UMN? Why / why not?
-

Other comments:
-
```

## After the session (facilitator)

- Collect forms. Log each F and ? with its case ID, device and the steps to reproduce.
- Reset demo data before the next group (`npm run demo:reset`).
