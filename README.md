<div align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./public/icons/Tandain_logo_dark.png">
    <img src="./public/icons/Tandain_logo.png" width="300" alt="Tandain Logo" />
  </picture>
  <p><strong>Watermark &amp; Sensor Dokumen Kependudukan 100% Offline — <em>Tandain dokumenmu, tanpa upload</em></strong></p>

  <p align="center">
    <a href="#"><img src="https://img.shields.io/badge/STATUS-PRODUCTION_READY-1F8A3D?style=for-the-badge" alt="Status" /></a>
    <a href="#"><img src="https://img.shields.io/badge/ARCHITECTURE-100%25_CLIENT--SIDE-0066D6?style=for-the-badge" alt="Client Side" /></a>
    <a href="#"><img src="https://img.shields.io/badge/NETWORK-CONNECT--SRC_'NONE'-1D1D1F?style=for-the-badge" alt="CSP Strict" /></a>
    <a href="#"><img src="https://img.shields.io/badge/VITE-6.X-646CFF?style=for-the-badge&logo=vite&logoColor=white" alt="Vite" /></a>
    <a href="#"><img src="https://img.shields.io/badge/PWA-100%25_OFFLINE-FF9500?style=for-the-badge" alt="PWA" /></a>
  </p>
  <p align="center">
    <a href="#"><img src="https://img.shields.io/badge/STORAGE-ZERO_PERSISTENCE-5856D6?style=for-the-badge" alt="Storage" /></a>
    <a href="#"><img src="https://img.shields.io/badge/TESTED_WITH-NODE_TESTS-30D158?style=for-the-badge" alt="Tests" /></a>
    <a href="#"><img src="https://img.shields.io/badge/DESIGN-APPLE_HIG-0066D6?style=for-the-badge&logo=apple&logoColor=white" alt="Design Apple HIG" /></a>
    <a href="#"><img src="https://img.shields.io/badge/LICENSE-MIT-8E8E93?style=for-the-badge" alt="License" /></a>
  </p>
</div>

---

## 📖 Tentang Tandain

**Tandain** adalah aplikasi web modern dan privat yang dirancang khusus untuk membubuhkan tanda air (*watermark*) pengaman serta penyensoran manual (*redaction*) pada salinan dokumen kependudukan dan arsip penting (KTP, Kartu Keluarga, NPWP, ijazah, transkrip nilai, buku nikah, dan sertifikat).

Aplikasi ini menggantikan layanan watermark daring yang mengharuskan pengguna mengunggah dokumen pribadi ke server pihak ketiga. Dengan **Tandain**, seluruh proses berjalan **100% di memori perangkat pengguna (client-side)** — tanpa server, tanpa akun, tanpa analitik, dan tetap bekerja penuh dalam mode offline.

---

## ✨ Fitur Utama

- **Paritas Pratinjau 1:1 (Identik dengan Hasil Ekspor)**: Menggunakan satu fungsi unifikasi `renderWatermark`. Ukuran huruf, jarak antar-ubin, dan variasi posisi dihitung relatif terhadap lebar dokumen (`% width`), sehingga hasil pratinjau identik dengan berkas ekspor resolusi penuh.
- **Auto Word-Wrap & Anti Tumpang Tindih**: Teks watermark panjang (hingga 120+ karakter) otomatis dipecah per kata dan dibatasi ruang aman pada pola **Penuh**, **Silang**, maupun **Tengah**, sehingga tidak pernah saling bertabrakan atau terpotong keluar kanvas.
- **Input Keperluan Cepat & Preset Tujuan**:
  - Cukup ketik keperluan (mis. `Bank BCA`, `HRD PT Maju`) untuk membentuk teks `HANYA UNTUK [KEPERLUAN] - [TANGGAL]` secara otomatis.
  - 4 preset tujuan bawaan: **Verifikasi Bank**, **Melamar Kerja**, **Pendaftaran**, dan **Verifikasi Akun** (pola silang).
  - Mendukung simpan dan hapus **preset kustom** di pengaturan lokal browser.
- **Pengaturan Stempel Presisi**:
  - Pilihan 3 pola: **Penuh** (*tiled*), **Silang** (*cross*), dan **Tengah** (*single*).
  - Kontrol terpisah untuk **Ukuran teks** (`1.5%`–`8.0%`) dan **Kepekatan** (`10%`–`80%`).
  - Penyesuaian lanjutan: sudut (`-90°` s/d `90°`), jarak horizontal/vertikal, acak posisi, baris selang-seling, garis tepi teks, serta palet warna & color picker.
  - **Proteksi Ekstra (Anti-AI)**: Opsi cepat untuk mempersulit penghapusan watermark oleh AI dengan mengombinasikan **Jaring Pengaman** (*guilloche wave mesh* halus di belakang teks), **Variasi Acak Per Cap** (kepekatan & sudut tiap ubin berbeda secara deterministik), dan **Garis Tepi Teks**.
- **Sensor Manual (Redaction)**: Gambar kotak hitam pekat di atas data sensitif (NIK, nomor rekening, tanda tangan). Mendukung geser, ubah ukuran, hapus satuan, **Hapus semua**, serta *Undo* (`Ctrl+Z` / `Cmd+Z`) dan *Redo* (`Ctrl+Y`).
- **Penghapusan Metadata EXIF Otomatis & Flattening**: Setiap gambar dirender ulang ke canvas murni sebelum ekspor sehingga metadata EXIF (lokasi GPS, tipe kamera, tanggal foto) terhapus permanen dan watermark menyatu dengan piksel.
- **Kontrol Format & Kualitas JPG**:
  - Ekspor **PNG** (tajam tanpa kompresi), **JPG** dengan pilihan kualitas (**Tinggi 92%**, **Sedang 75%**, **Ringkas 55%** untuk batas unggah formulir online), serta **PDF** multi-halaman (*flattened* via `pdf-lib`).
  - Dokumen **PDF multi-halaman** juga dapat diekspor ke gambar **PNG** atau **JPG** per halaman yang otomatis dikemas menjadi arsip **`.ZIP`**.
  - **Batch ZIP** (`JSZip`) untuk mengunduh banyak dokumen sekaligus, dan tombol **Bagikan** kondisional melalui *Web Share API* di perangkat yang mendukung.
- **Ringan & Cepat (*Lazy-Loading*)**: Library berat (`pdfjs-dist`, `pdf-lib`, `jszip`) dimuat secara dinamis hanya saat dibutuhkan, menjaga bundle JavaScript awal tetap ringan serta seluruh font (`@fontsource/plus-jakarta-sans`) dibundel lokal agar 100% bebas jaringan.
- **Animasi Logo Saat Proses Berat**: Overlay pemrosesan dengan logo asli Tandain, bilah progres, serta penghormatan `prefers-reduced-motion` yang muncul otomatis saat memuat/merender PDF, banyak dokumen, atau mengemas arsip Batch ZIP.

---

## 🔒 Arsitektur Keamanan & Zero-Network

### 1. Content Security Policy (CSP) Ketat
```html
default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; font-src 'self'; connect-src 'none'; worker-src 'self' blob:; object-src 'none'; base-uri 'none'; form-action 'none';
```
> Direktif `connect-src 'none'` memastikan browser menolak seluruh upaya permintaan jaringan keluar (`fetch`, `XHR`, `WebSocket`, CDN eksternal, maupun pelacakan).

### 2. Siklus Hidup Memori Murni (Zero Persistence)
- Dokumen hanya didekode ke RAM sebagai `ImageBitmap`.
- Tidak ada berkas, isi dokumen, maupun nama file yang pernah disimpan ke `localStorage`, `sessionStorage`, `IndexedDB`, atau `CacheStorage`.
- `localStorage` hanya menyimpan preferensi preset teks dan pilihan tema.

### 3. Pembersihan Memori Total & Hardening Input
- Saat tombol **Atur ulang** ditekan atau dokumen dihapus, `fullMemoryCleanup()` menutup seluruh `ImageBitmap`, mencabut semua `ObjectURL`, mengosongkan dimensi canvas (`0×0`), dan membersihkan referensi memori.
- **Proteksi Parser & Arsip**: Pembacaan PDF menonaktifkan eksekusi `eval` (`isEvalSupported: false`) dan membatasi maksimal **100 halaman** per PDF untuk mencegah kehabisan memori tab; ekspor Batch ZIP membersihkan karakter *path* ilegal serta menomori berkas duplikat secara otomatis; dan *Service Worker* (`sw.js`) membatasi *caching* hanya pada origin aplikasi sendiri.

---

## 🎨 Desain Sistem & Responsivitas

Dirancang mengikuti prinsip tipografi editorial (**Plus Jakarta Sans**), tata letak fungsional yang rapi, standar web modern (OpenGraph, *skip-to-content link*, navigasi keyboard penuh untuk daftar & tablist), serta aksesibilitas **WCAG 2.2 AA (`>= 4.5:1`)** termasuk *focus trap* modal:

| Aspek | Implementasi |
| :--- | :--- |
| **Landing Page Studio** | Halaman pembuka bergulir penuh dengan header sticky (navigasi *Cara kerja*, *Keamanan*, *FAQ* + aksi *Coba contoh*), hero 2-kolom dengan pratinjau kanvas nyata KTP ber-watermark & tersensor di atas kotak *drag-and-drop*, alur 3 langkah, 3 pilar privasi, FAQ ringkas, dan tautan **Dukung pengembang** di footer. |
| **Desktop (`>= 1025px`)** | Tata letak 3-pane studio: Sidebar daftar dokumen di kiri, Stage *dot-matrix* dengan bilah mode & *callout* sensor di luar area kanvas agar tidak menutupi dokumen, kanvas zoom dapat digulir vertikal & horizontal (`X/Y`), navigator halaman PDF di bawah kanvas, serta Inspector kanan dengan *swatch* warna pada preset. |
| **Tablet (`768px`–`1024px`)** | Tata letak adaptif 2-pane/3-pane dengan bilah dokumen horizontal dan tombol *Tambah* yang tetap terjangkau. |
| **Mobile (`<= 767px`)** | Halaman pembuka bergulir penuh, bilah dokumen *wrapping* bebas gulir samping di mode editor, kontrol kanvas di luar area gambar, *Bottom Sheet Drawer* (`36vh`/`68vh`) dengan tab *Watermark / Sensor / Unduh*, footer responsif ramah `safe-area-inset-bottom`, target sentuh diperbesar (`26px–44px`), dan input `16px`. |
| **Mode Terang & Gelap** | Palet identitas **Tandain** (*vermilion* `#D6360F` / `#C43310` dark + kertas hangat `#F6F5F1` / obsidian `#0B0D13`) dengan sinkronisasi `meta[name="theme-color"]` dan adaptasi logo (`Tandain_logo.png` / `Tandain_logo_dark.png`). |

---

## 🚀 Panduan Memulai Cepat

### Prasyarat
- [Node.js](https://nodejs.org/) (versi 18 ke atas disarankan)
- Browser modern dengan dukungan HTML5 Canvas & Web Workers

```bash
# 1. Klon repositori
git clone https://github.com/luthafiyyan/Tandain.git
cd Tandain

# 2. Pasang dependensi
npm install

# 3. Jalankan server pengembangan lokal
npm run dev

# 4. Cek sintaks JavaScript modul
npm run lint

# 5. Build produksi (hasil tersimpan di dist/)
npm run build

# 6. Pratinjau build produksi
npm run preview
```

---

## 🧪 Pengujian Otomatis

```bash
# 1. Uji unit watermark (paritas, pola, auto-wrap), redaction, PDF/ZIP, hygiene, & audit CSP
node test/run-tests.js

# 2. Uji konsistensi densitas ubin watermark pada orientasi landscape & portrait
node test/test-aspect-ratio.js

# 3. Uji penghapusan metadata EXIF (GPS, kamera, waktu)
node test/test-exif.js
```

### Matriks Pengujian Terverifikasi:
- [x] **Watermark Parity & Anti-Overlap**: Skala font/jarak berbasis persentase, pola `single`/`cross`/`tiled`, auto-wrap teks panjang 120+ karakter tanpa tabrakan, serta proteksi anti-AI (*jaring pengaman* & variasi acak per cap).
- [x] **Redaction Manager**: Koordinat normalisasi `[0..1]`, tambah, pilih, geser, ubah ukuran, hapus, dan Undo/Redo.
- [x] **PDF Flattening & Batch ZIP**: Validasi output biner `pdf-lib` dan `JSZip`.
- [x] **Storage Hygiene & Audit CSP**: Nol berkas di `localStorage`, nol aset eksternal di `dist/`, `connect-src 'none'` terpasang.
- [x] **EXIF Stripping**: Segmen metadata kamera/GPS terhapus 100% setelah rasterisasi ulang.

---

## 📁 Struktur Direktori

```
tandain/
├── docs/
│   └── audit/                  # Screenshot kondisi awal & akhir audit responsivitas
├── public/
│   ├── icons/                  # Logo light/dark, favicon, & ikon PWA terpusat (tanpa duplikat)
│   ├── favicon.ico
│   └── manifest.webmanifest    # Konfigurasi PWA offline (terpadu dengan palet Tandain)
├── src/
│   ├── core/
│   │   ├── cleanup.js          # Pelepasan memori & storage hygiene
│   │   ├── exporter.js         # Ekspor PNG, JPG (kualitas teratur), PDF, & ZIP (lazy-loaded)
│   │   ├── loader.js           # Pembaca gambar EXIF-aware & PDF (pdfjs-dist lazy-loaded)
│   │   ├── redact.js           # Mesin sensor manual koordinat relatif [0..1]
│   │   └── watermark.js        # Engine tunggal watermark & auto word-wrap
│   ├── styles/
│   │   ├── tokens.css          # Design tokens (warna WCAG AA, spasi 4/8px, radius, shadow)
│   │   ├── components.css      # Komponen dasar (Button, SegmentedControl, Slider, Switch, Modal, Toast)
│   │   └── main.css            # Tata letak aplikasi & media query desktop/tablet/mobile
│   ├── ui/
│   │   ├── exportController.js # Pengendali ekspor Unduh, Bagikan, & Batch ZIP
│   │   ├── presets.js          # Preset tujuan bawaan & kustom lokal
│   │   ├── preview.js          # Pratinjau canvas, split slider, zoom, & gestur sentuh
│   │   ├── sampleDoc.js        # Generator contoh KTP untuk uji cepat di browser
│   │   ├── sidebar.js          # Render daftar dokumen aman (bebas XSS)
│   │   ├── theme.js            # Sinkronisasi tema terang/gelap otomatis & ikon dinamis
│   │   └── toast.js            # Notifikasi floating pill
│   ├── sw.js                   # Sumber Service Worker PWA (InjectManifest)
│   └── main.js                 # Pengendali alur aplikasi
├── test/
│   ├── run-tests.js            # 11 pengujian unit & audit keamanan CSP
│   ├── test-aspect-ratio.js    # Uji konsistensi orientasi landscape/portrait
│   └── test-exif.js            # Uji sanitasi metadata EXIF
├── AUDIT.md                    # Laporan audit teknis & desain produk
├── index.html                  # Halaman aplikasi utama & meta CSP ketat
├── package.json
└── vite.config.js
```

---

## 👨‍💻 Pengembang

Dikembangkan dan dirawat oleh **[Luthafiyyan](https://www.threads.com/@luthafiyyan_)** · Dukung pengembangan melalui **[Trakteer / Teer.id](https://teer.id/luthafiyyan)**.

---

## 📄 Lisensi

Didistribusikan di bawah lisensi [MIT](LICENSE).
