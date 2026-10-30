# Sisa Kantin - Flow Spesifikasi Lengkap UI (Student & Canteen Staff)

## 1. Akun Mahasiswa (Grouped List + Bottom Sheets)
- **Profile Row**: Avatar inisial "RA", nama "Rina Anggraini", badge "Mahasiswa", email & nomor KTM terhubung.
- **Grouped List 1**: 
  - Bahasa -> value "Bahasa Indonesia" -> membuka Bottom Sheet Radio (Bahasa Indonesia / English).
  - Tema -> value "Sistem" -> membuka Bottom Sheet Radio (Sistem / Terang / Gelap).
  - Bantuan & FAQ, Ketentuan Layanan.
- **Grouped List 2 (Destructive)**: 
  - Keluar (teks merah dengan icon logout).
- **Interactive Sheets Preview**: Modal bottom sheet bahasa & tema dengan overlay backdrop gelap & radio button aktif.

---

## 2. Beranda Staf Kantin (Kantin A)
- **Header**: Gradien biru khas Sisa Kantin (`#0B1F5C` ke `#1F4FD8`), judul "Kantin A", subteks "Jumat, 30 Oktober".
- **Floating Summary Card**: "Pesanan masuk hari ini: 12", thin progress bar "8 diambil · 4 menunggu".
- **Quick Action Bar (4 Rounded-Square Tiles)**:
  1. Buat Penawaran
  2. Catat Produksi
  3. Prediksi Besok
  4. Menu
- **Ringkasan Hari Ini (Single Card 4 Kolom Hairline)**:
  - Tercatat: 6 | Ditawarkan: 18 | Dipesan: 12 | Diambil: 8
- **Pesanan Masuk List & Empty State**:
  - Item pesanan aktif dengan avatar inisial, "Nasi Ayam Geprek x2", kode "...9QTX", chip status siap diambil/menunggu.
  - Interactive switch toggle untuk melihat tampilan "Belum ada pesanan" (Empty state ilustratif + CTA "Buat penawaran").
- **Bottom Navigation Staf**: Beranda, Catatan, Tombol Lingkaran Menonjol (Raised Center) "Kode", Menu, Akun.

---

## 3. Catat Produksi (Canteen Speed Production Entry)
- **Header**: "Catat Produksi", subteks "Jumat, 30 Oktober · Sisa dihitung otomatis".
- **Compact Speed Rows (6 Menu)**:
  - 48px rounded food thumbnail.
  - Nama hidangan.
  - Dua stepper numerik inline "Dibuat" & "Terjual" (36px ghost minus & plus button, tap to type input).
  - Chip "Sisa" otomatis di kanan (Hijau jika ≥ 1, Abu-abu jika 0).
- **Sticky Bottom Action**: "3 menu belum disimpan" + tombol 52px "Simpan catatan".
- **Toast Preview**: Notifikasi toast melayang "Catatan tersimpan".

---

## 4. Menu & Tambah Menu (Staff Inventory & AI Form)
- **Layar Menu**:
  - Header dengan search bar + tombol "+ Tambah menu".
  - 6 Compact rows (64px photo / light blue category icon placeholder tile, harga "Rp 14.000 · Sayur", toggle aktif brand blue, badge "Nonaktif" untuk menu disabled).
- **Layar Tambah Menu (Full Screen Modal)**:
  - Dashed photo drop zone "Tambah foto menu" + preview state dengan opsi "Ganti" & "Hapus".
  - Tombol magic AI "Isi otomatis dari foto" + caption "AI bisa salah, periksa dulu".
  - Fields: Nama menu, Harga normal (prefix Rp), Chips kategori (Nasi, Mie, Sayur, Minuman, Camilan), Deskripsi (0/200), Toggle Aktif.
  - Interactive preview state: Shimmer AI loading & AI error banner ("AI sedang tidak tersedia, isi manual saja").
  - Sticky button "Simpan menu".

---

## 5. Buat Penawaran & Konfirmasi Pengambilan (Listing & Verification)
- **Layar Buat Penawaran (Single Scroll)**:
  - Step 1: Horizontally scrollable cards pilih menu (selected has blue ring & "Sisa hari ini: 6 porsi").
  - Step 2: Quantity stepper (porsi yang ditawarkan).
  - Step 3: Harga diskon + live preview card (coret Rp 18.000 -> Rp 10.800 + badge oranye "Hemat 40%").
  - Step 4: Batas ambil pills ("30 menit", "1 jam", "2 jam", "Pilih jam").
  - Live card preview mahasiswa + Sticky CTA "Tayangkan penawaran".
- **Layar Konfirmasi Pengambilan (Kode 8 Digit)**:
  - Input 8 kotak terpisah (format 4 + 4 dengan gap), font angka 28px bold, active focus ring.
  - Helper "Ketik kode dari mahasiswa", Tombol 52px "Konfirmasi" (disabled state sampai 8 digit terisi).
  - Interactive bottom sheets: Sukses (Check hijau, rincian pesanan & bayar kasir) dan Error sheet switcher (Kode tidak ditemukan, Sudah dipakai, Kedaluwarsa).

---

## 6. Prediksi Besok (Saturday 31 Okt Predictive AI Analytics)
- **Header**: "Prediksi Besok · Sabtu, 31 Oktober".
- **3 Metric Focus Rows**:
  - "Perkiraan sisa 4 porsi" | "Saran produksi 26" | "Saran diskon 30%".
  - Mini histogram bar komparasi 4 hari data + caption "Berdasar 4 hari data".
  - Badge abu-abu "Data simulasi".
  - Tombol tiap baris "Pakai saran diskon".
  - Row varian "Belum cukup data" dengan pesan edukatif ramah tanpa visual angka rusak.
