# DESIGN.md v2: Sisa Kantin

Source of truth for the look, layout and behavior of every screen. Replaces the previous DESIGN.md.

## 0. How to read this
- NEWEST LAYOUT REFERENCE (supersedes design/stitch/ for layout): design/stitch_sisa_kantin_app/. Each folder holds `code.html` (exact structure, spacing, classes, icons) and `screen.png`; `_1`/`_2` are variants, `_dark*` the dark versions. `spesifikasi_desain_sisa_kantin_lanjutan.md` there describes account, canteen home, daily log, menu, add menu, create listing, pickup code and Prediksi. Their mock content (names, KTM, numbers, photos) is never copied: section 12 still applies.
- The approved Stitch screens in design/stitch/{light,dark,admin}/ are the authority for LAYOUT.
- This file is the authority for TOKENS, SIZES, STATES and for the CORRECTIONS in section 12.
- design/stitch/DESIGN.light.md and DESIGN.dark.md are Stitch's raw exports. Their YAML front matter is auto-generated Material roles; do not use it directly. Where they conflict with each other or with this file, this file wins.
- Admin has no dark screens: derive admin dark mode from the dark tokens. Student and canteen have no wide-screen designs: see section 8.
- No invented content. Build only what this file describes. Every name, number and photo comes from the database, never from the UI code.

## 1. Brand and principles
Modern Indonesian fintech / super-app feel: trustworthy, clean, friendly. Blue is the brand and primary action color. Orange (light) or amber (dark) is ONLY for discounts, countdowns and low stock. Green is ONLY for success and savings. Food photography is the hero of every list.
1. Photo first on listings and menu rows.
2. Big numbers are the focal point (price, savings, stock, time left).
3. Flat and calm: surface tint and spacing separate things; borders and shadows are rare.
4. One focal point per screen; at most ONE floating summary card per screen.
5. Same quality in Indonesian and English, light and dark, phone and desktop.
The campus is UMN (Universitas Multimedia Nusantara). The name comes from src/config/campus.ts (name and short name), never hardcoded in screens.

## 2. Color tokens
Semantic tokens in src/theme. Prose below wins over Stitch front matter. Ratios were computed during design; check anything else by eye.

LIGHT
bg #F4F7FE | surface #FFFFFF | surfaceAlt #EAEFFD (inactive chips, skeleton) | primarySoft #EEF2FF (secondary button, soft tints)
border rgba(13,27,54,0.06) (decorative only) | borderInput #7A8BB0 (3.42:1 on white)
text #0D1B36 | textMuted #475779 | placeholder #5B6B8C (5.35:1; Stitch's 40% opacity was 1.91:1)
primary #1F4FD8 (white text 6.63:1) | primaryPressed #153EAE | onPrimary #FFFFFF | navy #0B1F5C (gradient start)
urgency #C2410C (5.18:1 on white) | urgencySoft #FFF0E5 | onUrgency #FFFFFF
success #0F7B55 (5.27:1) | successSoft #E3F6EE
danger #BA1A1A | dangerSoft #FFDAD6 with text #93000A
disabledBg #E2E8F0 | disabledText #64748B (3.86:1; Stitch's was 2.08:1)

DARK
bg #0F1115 | surface #1A1D24 | surfaceAlt #222631 (inputs, nested areas, hover) | primarySoft rgba(67,120,255,0.16) with text primaryText
border rgba(255,255,255,0.08) (decorative only) | borderInput #6B7280 (3.13:1 on input fill, 3.49:1 on surface)
text #F3F4F6 (15.33:1 on surface) | textMuted #9CA3AF (6.64:1) | placeholder #9CA3AF
primary #3666DE (white text 5.11:1; Stitch's #4378FF with white is only 3.91:1) | primaryPressed #2D57C0 (6.49:1)
primaryBright #4378FF (large fills, indicators, icons ONLY; 4.31:1 on surface) | primaryText #B4C5FF (links, active tab label, text on primarySoft; 9.94:1) | onPrimary #FFFFFF | navy #0B1F5C
urgency #F59E0B (7.85:1 on surface): chip fill rgba(245,158,11,0.15), border rgba(245,158,11,0.30)
success #10B981 (6.65:1): chip fill rgba(16,185,129,0.12), border rgba(16,185,129,0.25)
danger: text #FFDAD6 on container #93000A; outline/icon #FFB4AB
disabledBg #222631 | disabledText #6B7280
scrim rgba(15,17,21,0.75) with 12px backdrop blur

Header gradient in BOTH themes (as the approved dark screens do): linear-gradient(135deg, #0B1F5C 0%, #1F4FD8 100%).
Rules: orange/amber only for discount, countdown, low stock. Green only for success/savings. Never use a color as the only signal: pair status colors with text or an icon.

## 3. Typography
One family in both themes: Plus Jakarta Sans via @expo-google-fonts (weights 400, 500, 600, 700, 800), loaded before first paint with the splash held; system fallback if loading fails.
metric-xl 34/40 w800 ls -0.02em | metric-lg 28/34 w700 ls -0.01em | title-lg 20/26 w700 ls -0.01em | title-md 17/22 w600
body 15/21 w400 | body-medium 15/21 w500 | label-md 13/17 w600 | label-sm 12/16 w500 | caption-xs 11/14 w600 ls 0.02em (badges)
Prices, counts, countdowns and codes use tabular numbers. Pickup code: metric-xl, letter-spacing 6. Sentence case; no all-caps headings (micro labels may be uppercase caption-xs). Never below 11px; body never below 15px.

## 4. Shape, spacing, layout
Radii: card 20 | button 14 | input 14 | chip and status tag pill | bottom sheet 24 (top corners) | discount badge 6 | thumbnail 12.
Mobile base 390x844. Screen side margin 20. 8px rhythm (4px only inside badges and icon gaps). Card padding 16 or 20. Gutter 12.
Touch targets at least 44; primary buttons 52 high on mobile, 48 on admin desktop; inputs 50 high; chips 36 high.
Horizontal carousels bleed to the screen edge with 20px inner padding.

## 5. Elevation
LIGHT: everything is flat on bg (white cards, zero shadow, zero border). ONE floating summary card per screen: box-shadow 0 10px 25px -5px rgba(11,31,92,0.08). Bottom dock: rgba(244,247,254,0.92) + 12px backdrop blur + 1px top border rgba(13,27,54,0.04).
DARK: no shadows and no glows anywhere. Separate with surface level and the hairline border. The one floating card and sheets may use 0 4px 20px -2px rgba(0,0,0,0.45). Dock: rgba(15,17,21,0.92) + blur.
Never nest a card inside a card. Verify blur and boxShadow support on web and native; degrade gracefully.

## 6. Motion
Durations 120 / 200 / 320 ms, ease-out. Press: scale 0.98. List entrance: fade plus 8px rise, staggered 40ms, max 6 items. Skeleton shimmer while loading. Impact numbers count up once. Success states show a short check animation. With reduced motion on: no movement. Use the animation library the project already uses; verify web support.

## 7. Icons and imagery
One Icon wrapper (already in the project); outline or duotone, 20 or 24px, color from tokens. NO emoji anywhere, including greetings.
Photos come from storage via the existing signed-URL helper. Listing card photo 16:10; row thumbnails 1:1 (48, 56 or 64); detail hero full width. No photo: a compact tile with the category icon on primarySoft, never a large empty area. Discount badge top-left of the photo; countdown pill top-right. Do not download images from the internet.

## 8. Navigation and responsive behavior
Student bottom bar: Beranda, Pesanan, Dampak, Akun.
Canteen bottom bar: six equal tabs Beranda, Catatan, Penawaran, Kode, Menu, Akun (no raised center button; see section 15). Buat penawaran and Prediksi are reached from Beranda quick actions and the Penawaran tab.
Admin: left sidebar 240px (wordmark, Dasbor, Kantin, Penjualan, Akun, admin chip at the bottom) from 1024px up (student and canteen get the same sidebar, see below), content centered, max width 1440. Below 1024px: bottom bar (Dasbor, Kantin, Penjualan, Akun), side panels become full-screen sheets, tables become single-level stacked rows.
Active nav item: filled icon plus bold primary-colored label (bottom bar) or soft pill (sidebar). NEVER an outline box. Keyboard focus ring: 2px primary with 2px offset, focus-visible only, never clipped.
Student and canteen are responsive websites, not a phone column. Phones (under 768): full width, bottom bar. Tablet (768 to 1023): content centered up to 1120, bottom bar, hero headers become inset rounded cards. Desktop (1024 and up): the same 240px sidebar as admin (wordmark, role navigation, account chip), no bottom bar, content up to 1440 using the width: offer cards, order tickets, menu rows and prediction cards in 2 to 3 column grids, Detail with the photo beside the info and reserve panel (no bottom dock), Dampak and canteen Beranda in two columns, forms (Tambah/Ubah menu, Buat penawaran) in a centered 960 card with two columns, Catat produksi 840, Kode 560, Akun 640, sign-in as a split layout (brand panel left, form right). Pushed screens keep the sidebar and highlight their parent item. Listing detail uses an edge-to-edge photo on phones, with its back action offset below the status bar. In a narrow reserve dock, quantity controls and total stay together on the left of the action; stack the action underneath only when the panel is under 320px. Implemented by RoleShell, useBreakpoint, Screen (`cap`) and ResponsiveGrid.
Every route sets a document title on web.

## 9. Components (src/components/ui; themed; with loading, empty and error variants)
Button (primary, secondary, ghost, danger solid; loading; disabled), IconButton, Chip (filter), StatusChip (success, urgency, neutral, danger), Card, FloatingSummaryCard, ListingCard, PriceTag (strikethrough normal price, bold discount price), SavingsCallout ("Hemat Rp X (Y%)"), CountdownPill (urgency styling under 30 minutes), TicketCard (dashed tear line with notches), Stepper (light ghost buttons, tap number to type), Switch (brand colored, consistent in both themes), SegmentedControl, TextField (50 high, label above, 1.5px primary focus, helper and error text), CodeInput (8 boxes as 4+4, auto-uppercase, paste, ignores spaces and dashes), ImageDropzone (existing), Avatar (initials), BottomBar, Sidebar, DataTable (admin), SidePanel (admin, right, 480px), Dialog, BottomSheet, Toast, Skeleton, EmptyState, ErrorState, QuickAction tile (rounded square with icon and label), MetricRow (several metrics in ONE card separated by spacing).
Primary button: 52 high, radius 14, bold 15px. Secondary: primarySoft fill, primary text. Disabled: disabledBg and disabledText, still readable.

## 10. Copy and formats
Indonesian first, English mirrors it. Students: informal-polite "kamu". Canteen and admin: neutral, no pronoun. Currency "Rp 14.000" (period thousands, one space). Times "14.30 WIB", Asia/Jakarta. Countdowns "45 menit lagi". Errors say what happened and what to do; RPC and function errors use stable codes mapped to i18n keys. Remove all hardcoded strings; both id.json and en.json.

## 11. Screens (image files are in design/stitch/)
STUDENT
- 01 Masuk (also Daftar; canteen and admin use the same screen): gradient top with logo mark, wordmark "Sisa Kantin", tagline "Selamatkan makanan, hemat uang."; white rounded sheet: title "Masuk", fields "Email atau ID login" and "Kata sandi" (show/hide), primary "Masuk", link "Belum punya akun? Daftar". Daftar: name, email, password.
- 02 Beranda: greeting "Halo, {first name}" with "Kampus UMN" (config) and avatar initials; FloatingSummaryCard "Kamu sudah hemat" with Rp total (get_my_impact) and a success chip "{n} porsi diselamatkan"; section "Penyelamatan tersedia" with "Lihat semua"; chips: Semua, each active canteen, "Segera berakhir" (ends within 60 minutes); ListingCards (photo, "-40%" badge, countdown pill, title, "Sisa n porsi" chip, canteen name and location, PriceTag, round primary cart button that opens Detail). Skeleton, empty ("Belum ada penawaran hari ini"), error. Realtime stock stays.
- 03 Detail: full-bleed photo with round back button only; stock badge on the photo; content overlapping the photo: canteen and location, title, large PriceTag, SavingsCallout; info rows with icons: "Batas ambil: Hari ini, maksimal 14.30 WIB (45 menit lagi)", "Lokasi pengambilan: {canteen}, {location}", "Pembayaran: Bayar di kasir saat mengambil"; listing description if any. Sticky dock: Stepper (1 to min(3, available)), "Total tagihan Rp ...", primary "Pesan sekarang". Sold-out and ended states disable the button but keep it readable.
- 04 Pesanan: title "Pesanan" with chip "{n} menunggu diambil"; SegmentedControl "Aktif (n)" and "Riwayat (n)". Active order = TicketCard (the one floating card): canteen and location, status chip "Siap diambil", item row (thumbnail, "{title} ({qty} porsi)", "Rp total · Bayar di kasir"), urgency strip "Ambil sebelum 14.30 WIB ({n} menit lagi)", label "Tunjukkan kode ini ke kasir kantin", the code in two groups of 4 plus its QR tile (section 15), button "Salin kode", text button "Batalkan pesanan" (confirm dialog). Riwayat: rows with thumbnail, title, canteen, total, date and chip Selesai (success) / Kedaluwarsa (neutral) / Dibatalkan (danger).
- 05 Dampak: title "Dampak"; FloatingSummaryCard "Total uang kamu hemat" Rp plus "{n} porsi makanan diselamatkan"; "Aktivitas mingguan" with 7 bars (Sen to Min, today highlighted, built from View elements) from picked-up orders; "Penyelamatan terbaru" rows with "Hemat Rp X". Empty state "Belum ada penyelamatan".
- 06 Akun: avatar initials, display name, email (student) or ID login (canteen, admin), role chip; grouped rows with icons and chevrons: Bahasa (bottom sheet with radio Bahasa Indonesia / English), Tema (bottom sheet: Sistem / Terang / Gelap), Ubah kata sandi (new password and confirm, minimum 10 characters), and in a separate group "Keluar" (danger).
CANTEEN
- 07 Beranda: gradient header: date, canteen name, location, chip "Aktif"; FloatingSummaryCard "Pesanan masuk hari ini" with the count and progress "{n} diambil · {m} menunggu"; 4 QuickActions: Buat penawaran, Catat produksi, Prediksi besok, Menu; "Ringkasan hari ini" = ONE card with 4 columns: Tercatat (menu), Ditawarkan (porsi), Dipesan (porsi), Diambil (porsi); "Pesanan masuk" with SegmentedControl Aktif / Selesai and rows: initials avatar, "{title} x{qty}", "...{last 4 of code} · {time ago}", total, status chip (Dipesan, Diambil, Kedaluwarsa, Dibatalkan). Empty state "Belum ada pesanan" with action "Buat penawaran". Realtime stays.
- 08 Catat produksi: title, date, hint "Sisa dihitung otomatis"; one row per active menu item: thumbnail 48, name, chip "Sisa n porsi" (success) / "Habis" (neutral) / "Belum diisi", and two Steppers "Dibuat" and "Terjual"; the Terjual value includes manually entered sales plus confirmed pickups for that Jakarta date and cannot be reduced below confirmed pickups. Only manually entered sales are written to the sales field. Remaining portions are produced minus the displayed Terjual count. Pickup confirmation refreshes Catatan automatically. Sticky dock: "{n} menu belum disimpan" and primary "Simpan catatan"; saved toast.
- 09 Menu: gradient header "Daftar menu" with "{canteen} · {n} menu aktif"; search field and button "+ Tambah"; category chips; rows: thumbnail 56 to 64, name, "Rp 14.000 · {category}", active Switch; inactive rows dimmed with chip "Nonaktif"; tapping a row opens Ubah menu.
- 10 Tambah menu / Ubah menu (same form, prefilled when editing): full screen with back/close; ImageDropzone ("Tambah foto menu"; mobile hint "Ketuk untuk memilih foto"; web hint "Seret foto ke sini atau klik untuk memilih"; replace and remove; no AI processing); fields Nama menu*, Harga normal* (Rp prefix, integer), Kategori chips (the five defaults Nasi, Mie, Sayur, Minuman, Camilan plus the canteen's own, with an "add" chip; section 15), "Tahan sampai (jam)" Stepper 1 to 24 (default 4) with helper "Batas waktu menu ini masih layak dimakan, ditentukan kantin.", Deskripsi singkat (0/200), Switch "Aktif" (helper: "Menu aktif muncul di catatan harian dan bisa ditawarkan"); sticky "Simpan menu". The photo belongs to the menu item.
- 11 Buat penawaran: title "Buat penawaran"; 4 numbered sections: (1) Pilih menu: horizontal cards with photo, selected check and ring, "Sisa hari ini: n porsi"; (2) Jumlah porsi: Stepper capped at today's leftover when a log exists, otherwise 99; (3) Harga diskon: price input with chips 30%, 40%, 50% (computed from the normal price), equal-gap chips independent of the recommendation indicator, and a "Rekomendasi: X%" badge below the row identifying the stored prediction's matching discount; live preview strikethrough then new price and "Hemat X%"; (4) Batas waktu ambil: "Dimasak pukul" (default now, editable) and the computed "Habiskan sebelum" chip, then chips 30 menit, 1 jam, 2 jam, "Pilih jam", helper "Ambil maksimal pukul {HH.mm} WIB"; the pickup deadline may not pass "Habiskan sebelum". Then "Tampilan untuk mahasiswa" using the real ListingCard. Dock: "Total potensi nilai Rp {qty x discount price}" and primary "Tayangkan penawaran". NO photo upload; the menu item's photo is used (placeholder if none).
- 12 Kode (Konfirmasi pengambilan): title and hint "Ketik kode dari aplikasi mahasiswa"; CodeInput; button "Cek kode" calls preview_pickup; on native phones a secondary "Pindai QR" button opens the scanner modal (section 15), which only fills the code and previews. Result card: "{title} x{qty}", total, "Pemesan: {display name}", "Pembayaran: bayar di kasir", note "Serahkan makanan dan terima pembayaran di kasir", button "Tandai sudah diserahkan" (confirm_pickup) with a success check. Errors by code (tidak ditemukan, sudah dipakai, kedaluwarsa, dibatalkan, bukan pesanan kantin ini). Below: "Hari ini": diambil, menunggu, kedaluwarsa counts; then "Riwayat" (Hari ini / 7 hari) rows: time, code, menu x qty, amount, status chip; "Muat lagi".
- Prediksi (NO Stitch screen; design it in this system): title "Prediksi besok" and date; one row-card per menu item: thumbnail, name, three metrics (Perkiraan sisa, Saran produksi, Saran diskon), caption "Perkiraan sisa besok: N porsi. Rata-rata meleset sekitar X porsi (berdasarkan N catatan)." or, without a backtest, "Perkiraan kasar dari rata-rata catatan." (never the label "AI", no accuracy promises), badge "Data simulasi" when applicable; "Belum cukup data" state; button "Pakai saran diskon" opens Buat penawaran prefilled.
- Akun: same as student 06.
ADMIN (desktop first)
- Page header on the plain canvas (no gradient band since follow-up 2c): dark title and muted subtitle, the notification bell on the title line, the page action (segmented control or button) on its own row under it so it wraps on phones.
- 01 Dasbor: title "Dasbor admin"; SegmentedControl Mingguan / Bulanan / Semua; FloatingSummaryCard with 3 metrics: Porsi diselamatkan, Rp dihemat, Kantin aktif ("{a} dari {n} kantin"); left card "Penyelamatan makanan per kantin" (horizontal bars, sorted); right card "Perlu perhatian": canteens with no activity in 7 days, accounts that never signed in, inactive canteens, each with "Lihat"; empty state "Semua aman". Percent trends only if computed from real data.
- 02 Daftar kantin: title; search; chips Semua (n), Aktif (n), Nonaktif (n); button "+ Tambah kantin"; table columns: Kantin (icon, name, location), Status (chip), Penawaran aktif, Terakhir masuk ("Belum pernah" if never), action "Lihat"; inactive rows dimmed; empty state.
- 03 Detail kantin: link "Kembali ke daftar kantin"; header card: icon, name, status chip, location, ID login; buttons "Ubah" and "Nonaktifkan" (or "Aktifkan kembali" when inactive); tabs Ringkasan, Akun, Riwayat perubahan. Ringkasan: one metrics card (Menu aktif, Penawaran aktif, Porsi diselamatkan, Total dihemat), "Tren porsi mingguan" bars, "Menu paling diminati" (top 3 by picked-up quantity). Akun: one account card: ID login with Salin, status, "Terakhir masuk", note "Satu akun dipakai bersama oleh semua staf kantin ini", button "Reset kata sandi". Riwayat: timeline from the audit log (actor name, action, relative time).
- 04 Akun siap (modal after creating): check icon, "Kantin berhasil dibuat", credentials card with ID login and kata sandi awal, each with "Salin"; warning "Kata sandi hanya ditampilkan sekali. Simpan dan berikan ke staf kantin."; button "Selesai".
- 05 Tambah kantin (right SidePanel, full screen on phone): Nama kantin*, Lokasi*, ID login* (helper "Dipakai staf untuk masuk. Tidak harus email asli."; inline error "ID login sudah dipakai"), Kata sandi awal* (show/hide, "Buat otomatis"), Switch Aktif, note "Satu akun dipakai bersama oleh semua staf kantin"; buttons "Buat kantin dan akun" and "Batal".
- 06 Dialog Reset kata sandi: target account, notice "Kata sandi lama langsung tidak berlaku. Staf perlu masuk lagi dengan kata sandi baru.", field Kata sandi baru with "Buat otomatis", buttons "Batal" and "Reset kata sandi"; result state shows the new password once with "Salin".
- 07 Dialog Nonaktifkan kantin: consequence list with real counts ("{n} penawaran aktif ditutup", "{m} pesanan yang belum diambil dibatalkan", "Kantin tidak muncul di aplikasi mahasiswa", "Akun staf tidak bisa masuk", "Data dan riwayat tetap tersimpan", "Bisa diaktifkan kembali kapan saja"); buttons "Batal" and solid danger "Nonaktifkan kantin". Reactivation dialog: "Aktifkan kembali {name}?" with the note that closed listings stay closed.
- 08 Ubah kantin (right SidePanel): Nama kantin, Lokasi, ID login (read-only); buttons "Simpan perubahan" and "Batal".
- 09 Akun admin: header "Pengaturan akun"; profile card (initials, display name, login, chip "Admin"); rows Bahasa, Tema, Ubah kata sandi; "Keluar" (danger).

## 12. Corrections to the Stitch screens (apply always; do NOT build these)
A. Wrong campus content: any "UI", "Depok", "ui.ac.id", "NIM", "NIP", "KTM", ".ac.id domain" hint, "BPLM & Logistik", "Kampus Hijau", "Admin Kampus Depok". The campus is UMN (src/config/campus.ts). The app has no NIM, NIP or KTM fields and no email-domain rule.
B. Login: remove the SSO button and its divider, the KTM/voucher info box, the "840+ porsi" chip, the "Gerakan peduli pangan kampus" badge, and the domain hint. (A "Lupa kata sandi?" link IS built since follow-up 2d: link style under the password field, opening the forgot-password screen.) Field label: "Email atau ID login".
C. No emoji anywhere (Stitch's greeting has one).
D. No food-safety or quality claims anywhere: remove "Makanan layak, higienis & terverifikasi kampus", "Kondisi makanan...", "Terverifikasi otomatis", "Terverifikasi BPLM & Logistik".
E. Payment is only "Bayar di kasir saat mengambil". No QRIS, no "Tunai / QRIS", no "Lunas via QRIS". The only QR is the pickup-code QR on the student ticket (payload = the code) and the canteen scanner on native phones; no "Verifikasi QR Canteen".
F. Not built: share and bookmark buttons, push notifications (the bell opens the in-app inbox only), Bantuan & FAQ, Ketentuan Layanan, 2FA, active-session list, IP address, email-notification toggle, "Unduh laporan", "Live update" and "Dampak realtime" tags, "Sistem siap", shifts ("Shift Siang"), "Staf On-Duty", "Buka · Aktif" and operating hours (07.00 to 14.00), "Kapasitas maks.", "Update otomatis setiap 15 menit", promo or info cards on the canteen list, levels and gamification, CO2 or emission figures, "Sinkronisasi otomatis dengan katalog mahasiswa", encryption or version footers, order numbers like "#SK-4921", "Tips cepat" claims, the "Simulasi & hasil verifikasi" switcher (a design-time demo), order notes like "Level 3 Pedas", "Min. diskon 30%", "Optimal untuk porsi sisa makan siang", "Sesuai jam buka", per-menu "Stok: n porsi" (menu items have no stock; show the category), "Hall 1" lines, "Lihat semua daftar menu" in admin.
G. Numbers and names: none hardcoded. Trend deltas ("+3 dari kemarin", "+28%", "+18,4%") appear only if computed from real data; otherwise omit. Names like "Rina", "Barokah", "Bu Nur", "Mas Bowo", "Rian Pratama" are mock and never go into code or seed data.
H. Titles: the create-listing screen is "Buat penawaran" (not "Detail Pesanan"); the admin tab "Akun Staf" is "Akun"; the button "Tambahkan Kantin" is "+ Tambah kantin".
I. Admin: no operating-hours field, no editing of ID login after creation, no delete canteen, no "add staff" anywhere.

## 13. Accessibility
Contrast per section 2. Visible keyboard focus. Labels on every control and icon-only button. Status never by color alone. Text scales with system font size without clipping. Reduced motion respected. Nothing overflows horizontally at 360px.

## 14. Done for this redesign
Tokens only (no raw hex, font names or magic numbers outside src/theme); both themes and both languages; every screen in section 11 built; section 12 respected. The owner reviews the UI manually.

## 15. Follow-up 2 elements (reuse the tokens above; no emoji, no nested cards)
- Canteen bar: six equal tabs (icon 24 + label caption-xs 11px when there are more than five items; reduced side padding so it fits at 360px). No raised center button. Penawaran sits next to Catatan.
- Notification bell: IconButton with the "bell" icon in the role header (student Beranda hero, canteen Beranda and Penawaran headers, every admin page title row); unread badge = dangerSolid pill (min 18) at the top right with onDanger caption-xs text, "9+" above nine. Inbox rows inside one card: round icon tile (primarySoft when unread, surfaceAlt when read), title (bold when unread), body, relative time, unread dot (primaryBright, 8). Action "Tandai semua dibaca" (secondary compact) in the header; "Muat lagi" below.
- QR tile: white (qrPaper) rounded tile with a 16px quiet zone and qrInk modules in BOTH themes, 168px, centered above the text code inside the ticket's bottom half.
- Scanner modal (native only): full-screen camera, dark shade overlay with a 240px framed square (3px white border, card radius), hint under the frame, title and round close button at the top. No torch. Permission or camera errors show an icon, the message and (when possible) "Izinkan kamera"; manual entry always stays available.
- "Habiskan sebelum HH.mm" chip: StatusChip urgency tone with the utensils-crossed icon, on listing cards, listing detail, the order ticket, Penawaran cards and Buat penawaran. Neutral copy: it is the canteen's own limit, never a safety claim.
- Category chips: the five defaults (labels via i18n) plus custom ones, then an "add" chip with a plus icon that opens an inline name field; "Kelola kategori" lists custom categories with a delete IconButton (disabled while used).
- Penawaran: SegmentedControl Aktif / Riwayat beside "Buat penawaran"; one flat card per offer: thumbnail, title, status chip (Aktif success, Habis/Kedaluwarsa/Ditutup neutral, Dibatalkan danger), PriceTag, a surfaceAlt strip with Sisa / Dipesan / Diambil counts, "Ambil sebelum" line and the "Habiskan sebelum" chip, actions Batalkan or Hapus (ghost) and Ubah (secondary). Edit is a BottomSheet; cancel/delete is a Dialog that lists the real consequences.
- Admin Penjualan: period SegmentedControl on the gradient (7 hari / 30 hari / Semua), soft info card "only picked-up orders", DataTable (stacked rows below 1024) with a proportional primaryBright bar (8px track on surfaceAlt) under each canteen name, then the top-menus card with ranked rows and the same bars. The Dasbor gets a "Menu paling disukai" card (top 5, 30 days).
- Menu photo on native: under the drop/choose tile a secondary block button "Ambil foto dengan kamera" (camera icon). Web keeps the dropzone only.
- "Tahan sampai" shows the helper plus a live example line ("Contoh: dimasak pukul 16.00 dan tahan 4 jam, berarti habiskan sebelum 20.00.").
- Price inputs display dot grouping while typing ("20.000").
- Penawaran dari sisa (bulk): soft info card with "Buat penawaran dari sisa" on Catatan produksi when saved logs have leftovers; the bulk screen uses one flat card per item (thumbnail, name, leftover, include Switch; when included: portions Stepper, discount chips + price field, Dimasak pukul + Habiskan sebelum chip, deadline chips) and a dock with the count, potential total and "Tayangkan n".
- Sheets (follow-up 2d): on phones the BottomSheet slides up from the bottom (320 ms ease-out) over a fading scrim and closes with a swipe down on the handle or title (or the scrim, Escape/back, the close button); on tablet and desktop the same content is a centered modal (radius 24, max width 520) that fades and scales from 0.96. Reduced motion: no animation.
- Catatan produksi steppers: caption centered above, the - value + cluster centered; Terjual can never exceed Dibuat.
- Sold-out offers: card at reduced opacity on surfaceAlt (student listing cards and Penawaran cards) with the "Habis" chip; student home has a "Masih tersedia" toggle chip; Penawaran (Aktif) has chips Semua / Tersedia / Habis with counts.
- Admin Penjualan columns: Penjualan reguler (from logs; "Belum ada catatan" when none), Dari sisa, Total; the top-menus card has a Semua penjualan / Dari sisa switch.
- Auth: "Lupa kata sandi" screen, "Buat kata sandi baru" page and "Email terkonfirmasi" page use the AuthShell; every input has an example placeholder.
