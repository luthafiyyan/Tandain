# Audit Teknis & Desain Produk — Tandain

**Tanggal Audit:** 4 Desember 2026  
**Branch:** `refactor/audit-and-design-system`  
**Stack:** Vite 6.2, Vanilla JS (ES Modules), `@fontsource/inter`, `pdfjs-dist`, `pdf-lib`, `jszip`, `vite-plugin-pwa`

---

## Ringkasan Eksekutif

Aplikasi **Tandain** sudah memiliki fondasi privasi yang kuat: pemrosesan 100% di browser, CSP ketat (`connect-src 'none'`), penghapusan EXIF melalui re-rasterisasi canvas, serta seluruh unit test dasar (`6/6` di `test/run-tests.js`, plus `test-aspect-ratio.js` dan `test-exif.js`) lulus.

Namun, hasil inspeksi kode, pengujian browser langsung pada viewport **360px**, **768px**, dan **1440px**, serta audit aksesibilitas WCAG 2.2 AA menemukan beberapa masalah kritis yang perlu diselesaikan pada tahap refaktor:

1. **Responsivitas Mobile (360px) Rusak:** Terjadi *horizontal overflow* pada header atas, kartu dropzone, dan floating toolbar preview sehingga tombol **Atur ulang** dan **Perbesar (+)** terpotong keluar viewport, serta toast menimpa toolbar preview.
2. **Fitur Terputus di Mobile/Tablet:** Tombol **Tambah Dokumen** dan **Unduh Semua (.ZIP)** berada di `.sidebar-footer` yang disembunyikan (`display: none`) pada layar `<= 900px`.
3. **Kerentanan XSS DOM:** `updateSidebarList()` menyisipkan nama file pengguna langsung ke `innerHTML`.
4. **Kegagalan Kontras WCAG 2.2 AA:** Warna teks tersier (`#8E8E93` / `#636366`) dan warna aksen biru sistem (`#007AFF` dengan teks putih) memiliki rasio kontras di bawah standar minimum `4.5:1`.
5. **Arsitektur & Performa:** `src/main.js` berupa monolith 1.126 baris, terdapat dependency font tidak terpakai (`@fontsource/fraunces`, `@fontsource/jetbrains-mono`), serta library berat (`pdfjs-dist`, `pdf-lib`, `jszip`) dimuat sekaligus di bundle awal (904 KB JS).

---

## Kondisi Awal (Screenshot)

### 1. Mobile (360 × 800)
![Kondisi Awal Mobile 360px](docs/audit/before-360.png)

> Terlihat jelas pada lebar 360px: header kanan (tombol tema dan *Atur ulang*) terdorong keluar viewport, kartu dropzone bergeser/terpotong di kanan, dan tab *Unduh* pada bottom sheet terpotong di tepi kanan.

### 2. Tablet / Breakpoint Menengah (768 × 1024)
![Kondisi Awal Tablet 768px](docs/audit/before-768.png)

> Pada lebar 768px, layout langsung masuk ke mode mobile bottom sheet dan menyembunyikan sidebar dokumen, padahal ruang horizontal cukup untuk tata letak tablet yang lebih proporsional.

### 3. Desktop (1440 × 900)
![Kondisi Awal Desktop 1440px](docs/audit/before-1440.png)

> Tata letak 3 kolom rapi tanpa overflow, namun panel pengaturan di kanan dan sidebar kiri sudah tampil penuh meski belum ada dokumen yang dimuat, serta kontras label tersier (`DOKUMEN`, `PRESET`, footer) redup di dark mode.

---

## Hasil Baseline Teknis Saat Ini

- **Unit & Security Test:**
  - `node test/run-tests.js`: **6 lulus, 0 gagal**
  - `node test/test-aspect-ratio.js`: **Lulus** (skalabilitas preview vs export konsisten)
  - `node test/test-exif.js`: **Lulus** (EXIF stripping terverifikasi)
- **Network Requests (Browser):** 21 request, seluruhnya ke `localhost:5173` (0 request eksternal).
- **Console (Dev Mode):** 1 error CSP pada `@vite/client` WebSocket (`ws://localhost:5173/` diblokir oleh `connect-src 'none'`, membuktikan CSP aktif). Tidak ada error runtime dari kode aplikasi `src/*`.
- **Lighthouse:** Belum dijalankan secara otomatis karena CLI Lighthouse belum terpasang di lingkungan saat ini (akan diukur atau diaudit setelah tahap refaktor).

---

## Daftar Temuan Audit

### A. UI & Konsistensi Desain

| ID | Lokasi File | Masalah | Dampak | Solusi | Prioritas |
|----|-------------|---------|--------|--------|-----------|
| **A1** | `vite.config.js:16-17` vs `public/manifest.webmanifest:9-10` | Konflik warna tema manifest: `vite.config.js` masih memakai warna hijau lama (`#059669` / `#064e3b`), sedangkan `manifest.webmanifest` memakai `#007AFF` / `#F5F5F7`. | Saat PWA diinstal atau di-build, metadata warna splash screen tidak konsisten. | Satukan konfigurasi manifest agar hanya ada satu sumber kebenaran dengan palet design system baru. | **Sedang** |
| **A2** | `src/styles/main.css:638, 1258, 1340` & `src/ui/preview.js:366-376` | Nilai shadow (`0 6px 20px`, `0 16px 36px`, `0 4px 16px`) di-hardcode di beberapa kelas dan canvas, tidak sepenuhnya memakai design token. | Sulit menjaga konsistensi elevasi di light/dark mode. | Definisikan token elevasi (`--shadow-sm`, `--shadow-md`, `--shadow-lg`) di design system dan pakai secara merata. | **Rendah** |
| **A3** | `src/core/watermark.js:33, 36` & `src/ui/presets.js:62` | Fallback teks default masih berbunyi `"Hanya untuk [tujuan] - ..."` dan warna default `#059669` (hijau lama), serta nama preset `"Cap Tengah"` tidak selaras dengan opsi pola `"Tengah"`. | Inkonsistensi istilah antara preset dan kontrol pola. | Selaraskan copywriting preset dan default settings dengan bahasa Indonesia yang konkret. | **Rendah** |

---

### B. UX, Responsivitas & Alur Pengguna

| ID | Lokasi File | Masalah | Dampak | Solusi | Prioritas |
|----|-------------|---------|--------|--------|-----------|
| **B1** | `src/styles/main.css:1525-1660`, `index.html:19-69, 119-153` | **Horizontal overflow di 360px:** Toolbar atas (karena teks `"Diproses di perangkat ini"` terlalu lebar), kartu dropzone, tab bottom sheet, dan floating preview toolbar (`Hasil \| Belah \| Sebelum \| Sensor \| Undo \| Redo \| - \| +`) melebihi lebar 360px. | Tombol **Atur ulang**, ganti tema, dan zoom **Perbesar (+)** terpotong keluar layar di HP 360px; muncul scrollbar horizontal. | Ringkas label privasi di mobile (atau jadikan badge ringkas), buat `.stage-floating-bar` fleksibel/scrollable rapi atau 2 baris kompak tanpa overflow, dan pastikan `max-width: 100%` di semua container mobile. | **Kritis** |
| **B2** | `src/styles/main.css:1453, 1589` | `.sidebar-footer` disembunyikan (`display: none`) pada layar `<= 900px`, padahal tombol `#btnAddMoreDocs` (*Tambah Dokumen*) dan `#btnDownloadBatchZip` (*Unduh Semua .ZIP*) ada di dalamnya. | Pengguna HP dan Tablet Portrait tidak bisa menambah dokumen kedua atau mengunduh arsip ZIP setelah dokumen dimuat. | Sediakan tombol *Tambah* dan *Unduh Semua (.ZIP)* di bilah dokumen horizontal mobile/tablet dan/atau di panel Unduh. | **Kritis** |
| **B3** | `src/styles/main.css:1538-1544` | Pada mobile (`<= 768px`), `.toast-stack` ditempatkan di `top: 58px`, tepat menimpa `.stage-floating-bar`. | Setiap notifikasi muncul, pengguna HP tidak bisa melihat atau menekan tombol kontrol preview di bawahnya. | Posisikan toast di atas area kontrol bottom sheet atau di bagian bawah preview dengan offset aman agar tidak menutupi toolbar. | **Tinggi** |
| **B4** | `src/styles/main.css:1422, 1484` | Breakpoint `768px` masuk ke `@media (max-width: 768px)` (mode HP bottom sheet), bukan layout tablet. | Layar tablet 768px terasa sempit dan kehilangan kenyamanan 2-pane. | Ubah batas mobile ke `max-width: 767px` agar `768px` ke atas menggunakan layout tablet 2-pane yang lega. | **Sedang** |
| **B5** | `index.html:167-381`, `src/main.js:392-405` | Pada keadaan kosong (*empty state*), panel pengaturan watermark di kanan/bawah tetap terbuka penuh padahal belum ada dokumen yang dipilih. | Menambah beban visual pada layar pertama, terutama di HP di mana bottom sheet memakan hampir separuh layar. | Fokuskan layar pertama pada area pilih berkas + jaminan privasi; tampilkan panel pengaturan secara utuh setelah berkas dimuat (atau dalam keadaan ringkas/disabled yang jelas). | **Sedang** |
| **B6** | `index.html:341-366`, `src/main.js:971-1010` | Belum ada aksi **Bagikan** (`navigator.share` dengan file) untuk pengguna HP yang umumnya langsung mengirim dokumen ber-watermark ke WhatsApp/Email. | Langkah ekstra bagi pengguna HP (harus unduh dulu, buka galeri/file manager, baru bagikan). | Tambahkan tombol *Bagikan* kondisional bila `navigator.canShare({ files })` didukung perangkat, di samping tombol *Unduh*. | **Sedang** |

---

### C. Fungsi & Pemrosesan Dokumen

| ID | Lokasi File | Masalah | Dampak | Solusi | Prioritas |
|----|-------------|---------|--------|--------|-----------|
| **C1** | `src/core/loader.js:62-116`, `src/core/exporter.js:100-134` | PDF dirasterisasi seluruh halamannya sekaligus pada saat load (`RENDER_SCALE = 2.0`) tanpa batas atau indikator progres yang terlihat di UI; gambar beresolusi sangat tinggi (mis. > 20MP) tidak memiliki pengaman memori. | Berisiko membuat tab browser HP kehabisan memori atau terasa macet saat membuka PDF banyak halaman atau foto kamera resolusi raksasa. | Tampilkan status progres loading/ekspor yang jelas di UI dan tambahkan penanganan error yang informatif jika pemrosesan gagal karena ukuran/format file. | **Tinggi** |
| **C2** | `src/main.js:370-390` | Tidak ada validasi eksplisit untuk tipe file yang ditolak saat drag-and-drop maupun batas ukuran aman, serta pesan error saat `loadDocument()` gagal hanya berupa toast singkat. | Pengguna tidak tahu alasan file gagal dimuat (misalnya PDF terproteksi password atau format tidak didukung). | Tambahkan validasi ekstensi/MIME sebelum memanggil `loadDocument()` dan pesan error spesifik (termasuk deteksi PDF berpassword). | **Sedang** |
| **C3** | `src/ui/theme.js:10-42` | `initTheme()` memanggil `applyTheme(theme)` yang langsung menyimpan `tandain_theme` ke `localStorage` meski pengguna belum pernah mengganti tema secara manual. | Listener perubahan `prefers-color-scheme` sistem (`if (!localStorage.getItem(THEME_KEY))`) tidak pernah berjalan. | Pisahkan fungsi penerapan DOM (`setThemeAttribute`) dari penyimpanan preferensi manual ke `localStorage`. | **Sedang** |

---

### D. Privasi, Keamanan & Jaringan

| ID | Lokasi File | Masalah | Dampak | Solusi | Prioritas |
|----|-------------|---------|--------|--------|-----------|
| **D1** | `src/main.js:416-424` | `updateSidebarList()` menyisipkan `${doc.name}` langsung ke `innerHTML`. | Potensi XSS DOM jika nama file mengandung karakter HTML berbahaya (walau eksekusi skrip inline dicegah CSP). | Bangun elemen DOM daftar dokumen secara aman menggunakan `document.createElement` dan `textContent`. | **Kritis** |
| **D2** | `src/main.js:210-214`, `vite.config.js:11`, `public/sw.js` | Duplikasi Service Worker: `public/sw.js` ada bersama `src/sw.js`, dan `main.js` mendaftarkan `./sw.js` secara manual sementara `VitePWA` memakai `injectRegister: 'script'`. | Potensi konflik registrasi Service Worker dan pembaruan cache offline yang tidak terduga. | Hapus `public/sw.js` yang tidak terpakai dan gunakan satu mekanisme registrasi Service Worker resmi dari `vite-plugin-pwa`. | **Sedang** |

---

### E. Kualitas Kode, Dead Code & Memory Management

| ID | Lokasi File | Masalah | Dampak | Solusi | Prioritas |
|----|-------------|---------|--------|--------|-----------|
| **E1** | `src/main.js` (1.126 baris) | File `main.js` terlalu besar (monolith): mencampur state global, generator KTP contoh, kontrol DOM, sidebar, preset, shortcut, modal, dan ekspor. | Sulit dirawat, diuji secara terisolasi, dan rawan bug sinkronisasi antar-panel. | Pecah menjadi modul UI terstruktur (mis. `sidebar.js`, `toolbar.js`, `inspector.js`, `sampleDoc.js`, `toast.js`, `modal.js`) dan pisahkan state/controller. | **Tinggi** |
| **E2** | `package.json:12-14` | `@fontsource/fraunces` dan `@fontsource/jetbrains-mono` terpasang di `dependencies` tetapi tidak pernah diimpor atau digunakan di aplikasi. | Memperbesar `node_modules` dan membingungkan audit aset offline. | Hapus kedua dependency tak terpakai dari `package.json`. | **Sedang** |
| **E3** | `src/main.js:959` | Fitur *Simpan sebagai preset baru* masih memakai `window.prompt()` native browser. | Tampilan tidak seragam dengan dialog iOS/macOS, memblokir thread, dan kurang ramah di mobile/PWA. | Ganti dengan dialog/modal input inline sesuai design system. | **Sedang** |
| **E4** | `src/ui/preview.js:52-61` | Event listener global `window` (`pointermove`, `pointerup`, `resize`) didaftarkan di constructor tanpa method `destroy()` untuk pembersihan. | Berpotensi meninggalkan listener jika instance preview dibuat ulang. | Tambahkan method `destroy()` dengan `AbortController` atau referensi handler tersimpan. | **Rendah** |

---

### F. Aksesibilitas (WCAG 2.2 AA) & Performa

| ID | Lokasi File | Masalah | Dampak | Solusi | Prioritas |
|----|-------------|---------|--------|--------|-----------|
| **F1** | `src/styles/main.css:18-44, 68-90` | **Kontras warna gagal WCAG 2.2 AA (4.5:1):**<br>- Light mode: `#007AFF` dengan teks `#FFFFFF` pada tombol primer maupun sebagai warna teks link hanya ~`4.02:1`.<br>- Light mode: `--text-tertiary` (`#8E8E93`) di atas `#FFFFFF` hanya ~`3.32:1`.<br>- Dark mode: `--text-tertiary` (`#636366`) di atas `#000000` / `#2C2C2E` hanya ~`2.1:1`–`3.5:1`. | Teks sekunder, label section, link aksi, dan teks di tombol utama sulit dibaca oleh pengguna dengan gangguan penglihatan atau di bawah sinar matahari. | Sesuaikan token warna aksen untuk tombol/teks (mis. `#0066CC` atau `#005EC4` di light mode agar >= 4.5:1 dengan putih, dan `#0A84FF` / `#409CFF` di dark mode dengan kontras teruji) serta naikkan kontras `--text-secondary` dan `--text-tertiary` agar seluruh teks memenuhi minimal `4.5:1`. | **Kritis** |
| **F2** | `index.html`, `src/styles/main.css`, `src/main.js` | Kekurangan aksesibilitas keyboard & screen reader:<br>- `#toastContainer` tidak memiliki `aria-live="polite"`.<br>- `.ios-switch` menyembunyikan `<input>` tanpa `:focus-visible` ring di `.switch-slider`.<br>- `#resetModal` belum mendukung penutupan via `Escape` dan *focus trap*.<br>- Beberapa tombol kontrol (`color-dot`, preset) hanya mengandalkan `title` tanpa `aria-label`/`aria-pressed`. | Pengguna pembaca layar dan navigasi keyboard kesulitan mengoperasikan toggle, modal konfirmasi, dan membaca notifikasi status. | Tambahkan `aria-live="polite"`, `:focus-within` / `:focus-visible` ring pada switch & seluruh kontrol, handler `Escape` + fokus otomatis di modal, serta `aria-label`/`aria-pressed` lengkap. | **Tinggi** |
| **F3** | `src/core/loader.js:8`, `src/core/exporter.js:8-9` | `pdfjs-dist`, `pdf-lib`, dan `jszip` di-import secara statis di level atas, menghasilkan bundle JS awal ~904 KB (319 KB gzip). | Memperlambat parsing & waktu muat awal di HP jaringan lambat/perangkat kelas menengah (memengaruhi skor Lighthouse Performance). | Gunakan dynamic `import()` (*lazy loading*) saat pengguna benar-benar membuka PDF atau mengekspor ke PDF/ZIP. | **Tinggi** |

---

## Rencana Tahap Selanjutnya (Menunggu Persetujuan)

Jika hasil audit ini disetujui, pekerjaan akan dilanjutkan secara bertahap dengan commit kecil per tahap:
1. **Tahap 2 — Design System:** Token warna (terverifikasi WCAG AA 4.5:1), tipografi, spacing 4/8px, radius, shadow, light/dark mode, dan komponen dasar berstandar aksesibilitas penuh.
2. **Tahap 3 — Refaktor UI/UX:** Memperbaiki seluruh masalah responsivitas 360px–1440px, menyederhanakan layar awal, melengkapi aksi mobile (*Tambah Dokumen*, *Bagikan*, *ZIP*), dan menyempurnakan copywriting.
3. **Tahap 4 — Refaktor Kode & Verifikasi Akhir:** Memecah `src/main.js`, lazy-loading library berat, menghapus dead code (`public/sw.js`, `@fontsource/fraunces`, `@fontsource/jetbrains-mono`), memperluas unit test, serta mengambil screenshot sesudah & laporan akhir.
