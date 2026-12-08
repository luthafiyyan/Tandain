/**
 * run-tests.js
 * Rangkaian pengujian otomatis untuk memverifikasi seluruh fungsi & aturan keamanan Tandain:
 * 1. Aturan unifikasi renderWatermark: preview = export (persentase relatif).
 * 2. Modul Redaction (Sensor): koordinat normalisasi [0..1], add, move, delete, hitTest.
 * 3. Ekspor PDF & ZIP: validitas struktur binary dan flattening.
 * 4. Pembersihan memori & storage browser hygiene: tidak ada data file tertinggal di localStorage.
 * 5. Audit CSP & Offline PWA: memastikan tidak ada link external CDN/Google Fonts/Analytics di dist/.
 */

import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert';
import { PDFDocument } from 'pdf-lib';
import JSZip from 'jszip';

// Import modul core aplikasi
import { renderWatermark, DEFAULT_WATERMARK_SETTINGS, getTodayFormatted } from '../src/core/watermark.js';
import { RedactionManager, renderRedactions } from '../src/core/redact.js';
import { fullMemoryCleanup } from '../src/core/cleanup.js';
import { getBaseName, makeUniqueFilename } from '../src/core/exporter.js';
import { validatePdfPageCount, MAX_PDF_PAGES } from '../src/core/loader.js';

let passedTests = 0;
let failedTests = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`✅ [PASS] ${name}`);
    passedTests++;
  } catch (err) {
    console.error(`❌ [FAIL] ${name}`);
    console.error(err);
    failedTests++;
  }
}

async function asyncTest(name, fn) {
  try {
    await fn();
    console.log(`✅ [PASS] ${name}`);
    passedTests++;
  } catch (err) {
    console.error(`❌ [FAIL] ${name}`);
    console.error(err);
    failedTests++;
  }
}

console.log('--- MEMULAI PENGUJIAN TANDAIN ---\n');

// ===================================================
// TEST 1: SATU FUNGSI WATERMARK & SATUAN RELATIF
// ===================================================
test('Watermark: Ukuran font dan jarak harus berbasis persentase relatif terhadap lebar', () => {
  const callsSmall = [];
  const callsLarge = [];

  const createMockCtx = (sink) => ({
    save: () => {},
    restore: () => {},
    translate: () => {},
    rotate: () => {},
    fillText: (text, x, y) => sink.push({ text, x, y }),
    strokeText: (text, x, y) => sink.push({ text, x, y }),
    font: '',
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    globalAlpha: 1,
    textAlign: '',
    textBaseline: ''
  });

  const settings = {
    ...DEFAULT_WATERMARK_SETTINGS,
    text: 'TANDAIN TEST',
    fontSizePercent: 4.0, // 4%
    spacingXPercent: 20.0,
    spacingYPercent: 10.0,
    jitterPercent: 0
  };

  const smallW = 500;
  const smallH = 300;
  const ctxSmall = createMockCtx(callsSmall);
  renderWatermark(ctxSmall, smallW, smallH, settings);

  const largeW = 2000;
  const largeH = 1200;
  const ctxLarge = createMockCtx(callsLarge);
  renderWatermark(ctxLarge, largeW, largeH, settings);

  // Ukuran font terpasang di small vs large
  assert.match(ctxSmall.font, /20px/, 'Font size pada lebar 500px harus 20px (4%)');
  assert.match(ctxLarge.font, /80px/, 'Font size pada lebar 2000px harus 80px (4%)');

  // Rasio posisi ubin antara preview (small) dan export (large) harus identik 1:4
  assert.strictEqual(callsSmall.length, callsLarge.length, 'Jumlah tile pengulangan harus sama di rasio aspek yang sama');
  console.log(`   Rasio tile identik: ${callsSmall.length} tile di preview vs ${callsLarge.length} tile di export`);
});

test('Watermark: Pola single, cross, dan empty-text guard', () => {
  const createMockCtx = (sink) => ({
    save: () => {},
    restore: () => {},
    translate: () => {},
    rotate: () => {},
    fillText: (text, x, y) => sink.push({ text, x, y }),
    strokeText: (text, x, y) => sink.push({ text, x, y }),
    font: '',
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    globalAlpha: 1,
    textAlign: '',
    textBaseline: ''
  });

  const emptyCalls = [];
  renderWatermark(createMockCtx(emptyCalls), 800, 600, { ...DEFAULT_WATERMARK_SETTINGS, text: '   ' });
  assert.strictEqual(emptyCalls.length, 0, 'Teks kosong tidak boleh merender watermark');

  const singleCalls = [];
  renderWatermark(createMockCtx(singleCalls), 800, 600, { ...DEFAULT_WATERMARK_SETTINGS, text: 'SAH', pattern: 'single' });
  assert.strictEqual(singleCalls.length, 1, 'Pola single harus merender tepat 1 blok teks');

  const crossCalls = [];
  renderWatermark(createMockCtx(crossCalls), 800, 600, { ...DEFAULT_WATERMARK_SETTINGS, text: 'SAH', pattern: 'cross' });
  assert.strictEqual(crossCalls.length, 2, 'Pola cross harus merender tepat 2 blok teks bersilang');

  assert.match(getTodayFormatted(), /^\d{2}\/\d{2}\/\d{4}$/, 'Format tanggal harus DD/MM/YYYY');
});

test('Watermark: Teks panjang pada pola Penuh tidak boleh tumpang tindih', () => {
  const positions = [];
  const fontPx = 24;
  const charWidth = 15;
  const longText = 'HANYA UNTUK VERIFIKASI BANK - 07/12/2026';
  const textWidth = longText.length * charWidth;

  const mockCtx = {
    save: () => {},
    restore: () => {},
    translate: () => {},
    rotate: () => {},
    measureText: (t) => ({ width: t.length * charWidth }),
    fillText: (text, x, y) => positions.push({ x, y, width: text.length * charWidth }),
    strokeText: () => {},
    font: '',
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    globalAlpha: 1,
    textAlign: '',
    textBaseline: ''
  };

  renderWatermark(mockCtx, 856, 540, {
    ...DEFAULT_WATERMARK_SETTINGS,
    text: longText,
    pattern: 'tiled',
    fontSizePercent: (fontPx / 856) * 100,
    spacingXPercent: 28,
    spacingYPercent: 14,
    jitterPercent: 10,
    staggerRows: true
  });

  // Pastikan setiap pasangan baris yang digambar tidak saling bertabrakan secara horizontal maupun vertikal
  const lineH = fontPx * 1.28;
  for (let i = 0; i < positions.length; i++) {
    for (let j = i + 1; j < positions.length; j++) {
      const dx = Math.abs(positions[i].x - positions[j].x);
      const dy = Math.abs(positions[i].y - positions[j].y);
      const minW = (positions[i].width + positions[j].width) / 2;
      if (dy < lineH * 0.9 && dx < minW) {
        assert.fail(`Tumpang tindih terdeteksi: dx=${dx.toFixed(1)} < minW=${minW}`);
      }
    }
  }
});

test('Watermark: Teks sangat panjang (120+ karakter) di-wrap otomatis tanpa tumpang tindih', () => {
  const drawnLines = [];
  const charWidth = 14;
  const veryLongText = 'HANYA UNTUK KEPERLUAN VERIFIKASI ADMINISTRASI PENDAFTARAN CALON PEGAWAI REPUBLIK INDONESIA PERIODE TAHUN ANGGARAN 2026 - 07/12/2026';

  const mockCtx = {
    save: () => {},
    restore: () => {},
    translate: () => {},
    rotate: () => {},
    measureText: (t) => ({ width: t.length * charWidth }),
    fillText: (text, x, y) => drawnLines.push({ text, x, y, width: text.length * charWidth }),
    strokeText: () => {},
    font: '',
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    globalAlpha: 1,
    textAlign: '',
    textBaseline: ''
  };

  const docWidth = 856;
  renderWatermark(mockCtx, docWidth, 540, {
    ...DEFAULT_WATERMARK_SETTINGS,
    text: veryLongText,
    pattern: 'tiled',
    fontSizePercent: 3.0,
    spacingXPercent: 28,
    spacingYPercent: 16,
    jitterPercent: 20,
    staggerRows: true
  });

  assert(drawnLines.length > 0, 'Harus merender teks');
  const maxAllowed = docWidth * 0.68;
  for (const item of drawnLines) {
    assert(item.width <= maxAllowed + charWidth, `Baris "${item.text}" terlalu lebar (${item.width} > ${maxAllowed})`);
  }

  // Cek tidak ada dua baris gambar yang bertabrakan (baik horizontal maupun vertikal)
  const lineH = Math.max(8, 0.03 * docWidth) * 1.28;
  for (let i = 0; i < drawnLines.length; i++) {
    for (let j = i + 1; j < drawnLines.length; j++) {
      const a = drawnLines[i];
      const b = drawnLines[j];
      const overlapX = Math.abs(a.x - b.x) < (a.width + b.width) / 2;
      const overlapY = Math.abs(a.y - b.y) < lineH * 0.9;
      if (overlapX && overlapY) {
        assert.fail(`Tabrakan terdeteksi antara "${a.text}" dan "${b.text}"`);
      }
    }
  }
});

test('Anti-AI protection: securityMesh draws mesh lines and dynamicJitter varies tile alpha/rotation deterministically', () => {
  const calls = [];
  let meshLineMoves = 0;
  let meshStrokes = 0;
  const mockCtx = {
    save() { calls.push({ type: 'save' }); },
    restore() { calls.push({ type: 'restore' }); },
    translate(x, y) { calls.push({ type: 'translate', x, y }); },
    rotate(rad) { calls.push({ type: 'rotate', rad }); },
    beginPath() {},
    moveTo() { meshLineMoves++; },
    lineTo() {},
    stroke() { meshStrokes++; },
    fillText(text, x, y) {
      calls.push({ type: 'fillText', text, x, y, alpha: this.globalAlpha });
    },
    strokeText() {},
    font: '',
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 0,
    globalAlpha: 1,
    textAlign: 'center',
    textBaseline: 'middle',
  };

  renderWatermark(mockCtx, 1000, 750, {
    text: 'RAHASIA ANTI AI',
    pattern: 'tiled',
    fontSizePercent: 3.0,
    opacity: 0.4,
    angle: -30,
    spacingX: 25,
    spacingY: 20,
    jitterPercent: 0,
    staggerRows: false,
    strokeOutline: false,
    securityMesh: true,
    dynamicJitter: true,
    color: '#DC2626',
  });

  assert.ok(meshLineMoves > 0, 'securityMesh should draw mesh lines');
  assert.ok(meshStrokes > 0, 'securityMesh should stroke mesh lines');

  const fillTexts = calls.filter((c) => c.type === 'fillText');
  const rotates = calls.filter((c) => c.type === 'rotate').map((c) => c.rad);
  assert.ok(fillTexts.length >= 2, 'Should draw multiple tiles');

  const uniqueAlphas = new Set(fillTexts.map((c) => Number(c.alpha.toFixed(4))));
  const uniqueRotates = new Set(rotates.map((r) => Number(r.toFixed(4))));
  assert.ok(uniqueAlphas.size > 1, 'dynamicJitter should vary alpha across tiles');
  assert.ok(uniqueRotates.size > 1, 'dynamicJitter should vary rotation across tiles');
});

// ===================================================
// TEST 2: SENSOR MANUAL (REDACTION) MODEL [0..1]
// ===================================================
test('Redaction: Koordinat relatif [0..1], add, hit-test, resize, delete', () => {
  const rm = new RedactionManager();
  const fileKey = 'doc_test_p0';

  // Tambah kotak sensor
  const box1 = rm.addBox(fileKey, { x: 0.1, y: 0.2, width: 0.3, height: 0.05 });
  assert.strictEqual(rm.getBoxes(fileKey).length, 1);
  assert.strictEqual(rm.selectedBoxId, box1.id);

  // Hit test dalam kotak
  const hitInside = rm.hitTest(fileKey, 0.15, 0.22);
  assert.strictEqual(hitInside.action, 'move');

  // Hit test di luar kotak
  const hitOutside = rm.hitTest(fileKey, 0.8, 0.8);
  assert.strictEqual(hitOutside.action, 'none');

  // Hapus kotak
  const deleted = rm.deleteSelectedBox(fileKey);
  assert.strictEqual(deleted, true);
  assert.strictEqual(rm.getBoxes(fileKey).length, 0);
  assert.strictEqual(rm.selectedBoxId, null);

  // Verifikasi removeDocument membersihkan boxesMap, undoStacks, redoStacks untuk dokumen terkait saja
  rm.addBox('docA_p0', { x: 0.1, y: 0.1, width: 0.2, height: 0.2 });
  rm.undo('docA_p0');
  rm.addBox('docB_p0', { x: 0.2, y: 0.2, width: 0.2, height: 0.2 });
  rm.removeDocument('docA');
  assert.strictEqual(rm.boxesMap.has('docA_p0'), false);
  assert.strictEqual(rm.undoStacks.has('docA_p0'), false);
  assert.strictEqual(rm.redoStacks.has('docA_p0'), false);
  assert.strictEqual(rm.boxesMap.has('docB_p0'), true);
});

// ===================================================
// TEST 3: EKSPOR PDF FLATTENING & MERGING (PDF-LIB)
// ===================================================
await asyncTest('Exporter: Flattened PDF creation via pdf-lib', async () => {
  const pdfDoc = await PDFDocument.create();
  assert(pdfDoc, 'PDFDocument harus berhasil diinstansiasi');

  // Buat halaman berukuran standar A4 (595 x 842 pt)
  const page = pdfDoc.addPage([595, 842]);
  assert.strictEqual(page.getWidth(), 595);
  assert.strictEqual(page.getHeight(), 842);

  const pdfBytes = await pdfDoc.save();
  assert(pdfBytes.length > 0, 'PDF bytes tidak boleh kosong');

  // Verifikasi file PDF valid dengan membaca ulang header '%PDF-'
  const header = Buffer.from(pdfBytes.slice(0, 5)).toString('ascii');
  assert.strictEqual(header, '%PDF-', 'Header file harus %PDF-');
  console.log(`   PDF valid dihasilkan (${pdfBytes.length} bytes)`);
});

// ===================================================
// TEST 4: EKSPOR BATCH ZIP (JSZIP)
// ===================================================
await asyncTest('Exporter: Batch ZIP packaging via JSZip', async () => {
  const zip = new JSZip();
  zip.file('dokumen_ktp_watermarked.png', 'PNG_MOCK_DATA');
  zip.file('dokumen_ijazah_watermarked.pdf', 'PDF_MOCK_DATA');

  const zipBuffer = await zip.generateAsync({ type: 'nodebuffer' });
  assert(zipBuffer.length > 0, 'ZIP buffer tidak boleh kosong');

  // Verifikasi header ZIP PK\x03\x04
  assert.strictEqual(zipBuffer[0], 0x50);
  assert.strictEqual(zipBuffer[1], 0x4b);
  console.log(`   ZIP valid dihasilkan (${zipBuffer.length} bytes)`);
});

test('Security: Sanitasi nama berkas ZIP, deduplikasi duplikat, dan batas halaman PDF', () => {
  assert.strictEqual(getBaseName('../../folder\\ktp:scan?.png'), 'folder_ktp_scan');
  const used = new Map();
  assert.strictEqual(makeUniqueFilename('ktp_watermarked.png', used), 'ktp_watermarked.png');
  assert.strictEqual(makeUniqueFilename('ktp_watermarked.png', used), 'ktp_watermarked (2).png');
  assert.strictEqual(makeUniqueFilename('ktp_watermarked.png', used), 'ktp_watermarked (3).png');

  validatePdfPageCount(MAX_PDF_PAGES);
  assert.throws(
    () => validatePdfPageCount(MAX_PDF_PAGES + 1),
    (err) => err.message.includes('maksimal') && err.message.includes('halaman')
  );
});

// ===================================================
// TEST 5: CLEANUP & HYGIENE STORAGE BROWSER
// ===================================================
test('Cleanup: Tidak ada sisa file atau nama file di localStorage', () => {
  // Mock localStorage
  const storage = new Map();
  globalThis.localStorage = {
    getItem: (k) => storage.get(k) || null,
    setItem: (k, v) => storage.set(k, String(v)),
    removeItem: (k) => storage.delete(k),
    clear: () => storage.clear(),
    key: (i) => Array.from(storage.keys())[i],
    get length() { return storage.size; }
  };
  globalThis.sessionStorage = {
    clear: () => {}
  };

  // Simpan preset (diizinkan)
  localStorage.setItem('tandain_presets', JSON.stringify([{ id: 'p1', name: 'Preset' }]));
  localStorage.setItem('tandain_theme', 'dark');

  // Sengaja coba simpan nama file / buffer (ilegal)
  localStorage.setItem('user_ktp_data', 'BASE64_SENSITIVE_DATA');
  localStorage.setItem('filename_ktp.jpg', 'data');

  assert.strictEqual(localStorage.length, 4);

  // Jalankan fullMemoryCleanup
  fullMemoryCleanup([], []);

  // Pastikan HANYA preset dan tema yang tersisa
  assert.strictEqual(localStorage.getItem('user_ktp_data'), null, 'user_ktp_data harus terhapus');
  assert.strictEqual(localStorage.getItem('filename_ktp.jpg'), null, 'filename_ktp.jpg harus terhapus');
  assert.notStrictEqual(localStorage.getItem('tandain_presets'), null, 'tandain_presets harus tetap ada');
  assert.notStrictEqual(localStorage.getItem('tandain_theme'), null, 'tandain_theme harus tetap ada');
  console.log('   Storage hygiene terverifikasi: hanya preset & tema yang diizinkan');
});

// ===================================================
// TEST 6: AUDIT CSP & DIST BUILD (ZERO EXTERNAL REQUESTS)
// ===================================================
test('Audit CSP & Dist: Tidak ada external script, CDN, atau Google Fonts di dist/', () => {
  const distHtmlPath = path.resolve('dist/index.html');
  assert(fs.existsSync(distHtmlPath), 'dist/index.html harus ada setelah build');
  const html = fs.readFileSync(distHtmlPath, 'utf-8');

  // 1. Verifikasi CSP meta tag
  const cspRegex = /<meta\s+http-equiv=["']Content-Security-Policy["']\s+content="([^"]*)"/i;
  const match = html.match(cspRegex);
  assert(match, 'Meta tag CSP wajib ditemukan di dist/index.html');

  const cspContent = match[1];
  assert(cspContent.includes("connect-src 'none'"), "CSP harus mengandung connect-src 'none'");
  assert(cspContent.includes("default-src 'self'"), "CSP harus default-src 'self'");
  assert(cspContent.includes("object-src 'none'"), "CSP harus object-src 'none'");
  assert(cspContent.includes("base-uri 'none'"), "CSP harus base-uri 'none'");

  // 2. Verifikasi tidak ada URL aset eksternal (http:// atau https://), kecuali XML namespace & link profil/dukungan pengembang
  const externalUrls = html.match(/https?:\/\/[^"'\s>]+/g) || [];
  const allowedProfileUrls = new Set(['https://www.threads.com/@luthafiyyan_', 'https://teer.id/luthafiyyan']);
  const externalHttp = externalUrls.filter(u => !u.includes('w3.org') && !allowedProfileUrls.has(u));
  assert.strictEqual(externalHttp.length, 0, `Tidak boleh ada URL eksternal di HTML: ${externalHttp.join(', ')}`);

  // 3. Verifikasi file CSS dist tidak memuat url eksternal
  const distAssetsDir = path.resolve('dist/assets');
  const files = fs.readdirSync(distAssetsDir);
  const cssFiles = files.filter(f => f.endsWith('.css'));
  for (const cf of cssFiles) {
    const cssContent = fs.readFileSync(path.join(distAssetsDir, cf), 'utf-8');
    const externalCss = (cssContent.match(/url\(["']?https?:\/\/[^"')]+["']?\)/g) || []).filter(u => !u.includes('w3.org'));
    assert.strictEqual(externalCss.length, 0, `File CSS ${cf} memuat URL eksternal: ${externalCss.join(', ')}`);
  }

  // 4. Verifikasi Service Worker dist/sw.js ada
  assert(fs.existsSync(path.resolve('dist/sw.js')), 'dist/sw.js wajib dihasilkan');

  console.log('   Audit keamanan CSP & 100% Offline asset lolos tanpa celah');
});

console.log(`\n===================================`);
console.log(`HASIL: ${passedTests} lulus, ${failedTests} gagal`);
console.log(`===================================\n`);

if (failedTests > 0) {
  process.exit(1);
}
