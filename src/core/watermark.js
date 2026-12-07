/**
 * watermark.js
 * SATU-SATUNYA fungsi rendering watermark yang digunakan baik untuk
 * preview interaktif maupun saat export resolusi penuh.
 *
 * Semua dimensi memakai persentase relatif terhadap lebar (width) gambar,
 * sehingga hasil preview ukuran kecil identik 100% dengan ekspor ukuran asli.
 */

// Simple deterministic hash for consistent jitter across renders (prevents flickering)
function hash2d(x, y, seed = 1) {
  let h = (x * 374761393 + y * 668265263 + seed * 1013904223) ^ 0x5bf03635;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296; // 0..1
}

/**
 * Format string tanggal hari ini dalam format DD/MM/YYYY
 */
export function getTodayFormatted() {
  const d = new Date();
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  return `${day}/${month}/${year}`;
}

/**
 * Preset bawaan aplikasi
 */
export const DEFAULT_WATERMARK_SETTINGS = {
  text: `Hanya untuk [tujuan] - ${getTodayFormatted()}`,
  pattern: 'tiled',           // 'tiled' | 'single' | 'cross'
  fontSizePercent: 3.2,       // 3.2% dari lebar gambar
  color: '#059669',           // Hijau emerald default
  opacity: 0.30,              // 30% default
  angle: -25,                 // -25 derajat miring
  spacingXPercent: 28.0,      // 28% dari lebar gambar
  spacingYPercent: 16.0,      // 16% dari lebar gambar
  jitterPercent: 12.0,        // 12% variasi posisi agar sulit dihapus otomatis
  staggerRows: true,          // Baris selang-seling (pola bata)
  strokeOutline: false        // Garis tepi tipis agar terbaca di latar gelap/terang
};

function measureTextWidth(ctx, str, fontSizePx) {
  if (typeof ctx.measureText === 'function') {
    return ctx.measureText(str).width;
  }
  return str.length * fontSizePx * 0.6;
}

/**
 * Pecah teks watermark panjang per kata agar tidak keluar batas kanvas atau terlalu melebar.
 */
function wrapWatermarkLines(ctx, rawText, maxLineWidth, fontSizePx) {
  const paragraphs = rawText.split('\n');
  const wrapped = [];

  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) continue;

    if (measureTextWidth(ctx, trimmed, fontSizePx) <= maxLineWidth) {
      wrapped.push(trimmed);
      continue;
    }

    const words = trimmed.split(/\s+/);
    let currentLine = '';

    for (const word of words) {
      const candidate = currentLine ? `${currentLine} ${word}` : word;
      if (measureTextWidth(ctx, candidate, fontSizePx) <= maxLineWidth) {
        currentLine = candidate;
      } else {
        if (currentLine) {
          wrapped.push(currentLine);
          currentLine = '';
        }
        // Jika satu kata tunggal melebihi maxLineWidth, pecah per karakter
        if (measureTextWidth(ctx, word, fontSizePx) > maxLineWidth) {
          let chunk = '';
          for (const ch of word) {
            const nextChunk = chunk + ch;
            if (measureTextWidth(ctx, nextChunk, fontSizePx) > maxLineWidth && chunk) {
              wrapped.push(chunk);
              chunk = ch;
            } else {
              chunk = nextChunk;
            }
          }
          currentLine = chunk;
        } else {
          currentLine = word;
        }
      }
    }

    if (currentLine) {
      wrapped.push(currentLine);
    }
  }

  return wrapped.length > 0 ? wrapped : [rawText];
}

/**
 * Render watermark ke konteks canvas
 *
 * @param {CanvasRenderingContext2D} ctx - Konteks canvas 2D
 * @param {number} width - Lebar target canvas (px)
 * @param {number} height - Tinggi target canvas (px)
 * @param {typeof DEFAULT_WATERMARK_SETTINGS} settings - Pengaturan watermark
 */
export function renderWatermark(ctx, width, height, settings = DEFAULT_WATERMARK_SETTINGS) {
  if (!ctx || width <= 0 || height <= 0) return;
  const text = (settings.text || '').trim();
  if (!text) return;

  ctx.save();

  const pattern = settings.pattern || 'tiled';
  const fontName = `'Inter', system-ui, -apple-system, BlinkMacSystemFont, sans-serif`;

  // 1. Hitung ukuran font berbasis persentase lebar (resolusi independen)
  let fontSizePx = Math.max(8, (settings.fontSizePercent / 100) * width);
  ctx.font = `700 ${fontSizePx}px ${fontName}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // 2. Auto-wrap teks panjang agar tetap proporsional dan tidak terpotong atau bertabrakan
  const maxAllowedWidth = pattern === 'single'
    ? width * 0.82
    : pattern === 'cross'
      ? Math.min(width, height) * 0.78
      : width * 0.68;

  let lines = wrapWatermarkLines(ctx, text, maxAllowedWidth, fontSizePx);
  let lineHeight = fontSizePx * 1.28;

  // Untuk pola tunggal/silang, pastikan blok multi-baris tidak melampaui tinggi dokumen
  if ((pattern === 'single' || pattern === 'cross') && lines.length * lineHeight > height * 0.82) {
    const scaleDown = (height * 0.82) / (lines.length * lineHeight);
    fontSizePx = Math.max(8, fontSizePx * scaleDown);
    ctx.font = `700 ${fontSizePx}px ${fontName}`;
    lines = wrapWatermarkLines(ctx, text, maxAllowedWidth, fontSizePx);
    lineHeight = fontSizePx * 1.28;
  }

  // 3. Setup warna dan opacity
  ctx.globalAlpha = Math.max(0.01, Math.min(1, settings.opacity ?? 0.3));
  ctx.fillStyle = settings.color || '#059669';

  if (settings.strokeOutline) {
    const isWhite = String(settings.color || '').toLowerCase() === '#ffffff';
    ctx.strokeStyle = isWhite ? 'rgba(0,0,0,0.5)' : 'rgba(255,255,255,0.7)';
    ctx.lineWidth = Math.max(1.5, fontSizePx * 0.08);
  }

  const totalBlockHeight = (lines.length - 1) * lineHeight;

  const renderTextBlock = (posX, posY) => {
    const blockStartY = posY - totalBlockHeight / 2;
    for (let l = 0; l < lines.length; l++) {
      const lineY = blockStartY + l * lineHeight;
      if (settings.strokeOutline) {
        ctx.strokeText(lines[l], posX, lineY);
      }
      ctx.fillText(lines[l], posX, lineY);
    }
  };

  const centerX = width / 2;
  const centerY = height / 2;
  const rad = ((settings.angle ?? -25) * Math.PI) / 180;

  // A. Pola Cap Tunggal di Tengah (Single Center Stamp)
  if (pattern === 'single') {
    ctx.translate(centerX, centerY);
    ctx.rotate(rad);
    renderTextBlock(0, 0);
    ctx.restore();
    return;
  }

  // B. Pola Diagonal Silang (Cross Stamp)
  if (pattern === 'cross') {
    ctx.save();
    ctx.translate(centerX, centerY);
    ctx.rotate(rad);
    renderTextBlock(0, 0);
    ctx.restore();

    ctx.save();
    ctx.translate(centerX, centerY);
    ctx.rotate(-rad);
    renderTextBlock(0, 0);
    ctx.restore();

    ctx.restore();
    return;
  }

  // C. Pola Penuh Berulang (Tiled repeating pattern - DEFAULT, bebas tumpang tindih)
  const maxLineWidth = lines.reduce((maxW, l) => {
    return Math.max(maxW, measureTextWidth(ctx, l, fontSizePx));
  }, 0);
  const blockHeight = lines.length * lineHeight;

  const minGapX = Math.max(fontSizePx * 1.6, maxLineWidth * 0.14);
  const minGapY = fontSizePx * 1.2;

  const requestedSpacingX = ((settings.spacingXPercent || 28) / 100) * width;
  const requestedSpacingY = ((settings.spacingYPercent || 16) / 100) * width;

  const spacingX = Math.max(fontSizePx * 2, maxLineWidth + minGapX, requestedSpacingX);
  const spacingY = Math.max(fontSizePx * 1.5, blockHeight + minGapY, requestedSpacingY);

  const safeSlackX = Math.max(0, (spacingX - maxLineWidth) * 0.4);
  const safeSlackY = Math.max(0, (spacingY - blockHeight) * 0.4);
  const jitterX = Math.min(((settings.jitterPercent || 0) / 100) * spacingX * 0.25, safeSlackX);
  const jitterY = Math.min(((settings.jitterPercent || 0) / 100) * spacingY * 0.25, safeSlackY);

  const diagonal = Math.hypot(width, height);
  ctx.translate(centerX, centerY);
  ctx.rotate(rad);

  const startX = -diagonal;
  const endX = diagonal;
  const startY = -diagonal;
  const endY = diagonal;

  let rowIndex = 0;
  for (let y = startY; y <= endY; y += spacingY) {
    let colIndex = 0;
    const rowOffset = (settings.staggerRows && (Math.abs(rowIndex) % 2 === 1)) ? spacingX * 0.5 : 0;

    for (let x = startX - spacingX; x <= endX + spacingX; x += spacingX) {
      let jitX = 0;
      let jitY = 0;
      if (jitterX > 0 || jitterY > 0) {
        const randX = hash2d(rowIndex, colIndex, 101) * 2 - 1;
        const randY = hash2d(rowIndex, colIndex, 202) * 2 - 1;
        jitX = randX * jitterX;
        jitY = randY * jitterY;
      }

      const posX = x + rowOffset + jitX;
      const posY = y + jitY;

      renderTextBlock(posX, posY);
      colIndex++;
    }
    rowIndex++;
  }

  ctx.restore();
}
