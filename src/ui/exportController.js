/**
 * exportController.js
 * Pengendali ekspor dokumen (Unduh PNG/JPG/PDF, Bagikan via Web Share, & Batch ZIP).
 */

import { exportDocument, exportBatchAsZip, triggerDownload } from '../core/exporter.js';

export function setupDownloadControls({
  getState,
  showToast,
  showProcessingOverlay,
  updateProcessingOverlay,
  hideProcessingOverlay
}) {
  let exportFormat = 'png';
  let jpgQuality = 0.92;

  const formatBtns = document.querySelectorAll('.format-btn');
  const qualityBtns = document.querySelectorAll('.quality-btn');
  const jpgQualityRow = document.getElementById('jpgQualityRow');
  const formatHintText = document.getElementById('formatHintText');
  const formatLabel = document.getElementById('downloadFormatLabel');
  const btnDownload = document.getElementById('btnDownloadActive');
  const btnDownloadTop = document.getElementById('btnDownloadActiveTop');
  const btnShare = document.getElementById('btnShareActive');
  const btnBatchZip = document.getElementById('btnDownloadBatchZip');
  const btnBatchZipCompact = document.getElementById('btnDownloadBatchZipCompact');

  const FORMAT_HINTS = {
    png: 'Tajam tanpa kompresi. Metadata EXIF otomatis dihapus.',
    jpg: 'Ukuran berkas lebih kecil, cocok untuk batas unggah formulir online.',
    pdf: 'Siap cetak dan gabung multi-halaman. Seluruh teks diratakan (flattened).'
  };

  if (btnShare && typeof navigator.share === 'function' && typeof navigator.canShare === 'function') {
    btnShare.style.display = 'inline-flex';
  }

  const updateFormatUI = () => {
    const { loadedDocuments, activeDocIndex } = getState();
    const doc = loadedDocuments[activeDocIndex];
    const isMultiPageImageExport = Boolean(doc && doc.pages.length > 1 && exportFormat !== 'pdf');

    if (formatLabel) {
      formatLabel.textContent = isMultiPageImageExport
        ? `${exportFormat.toUpperCase()} · ZIP`
        : exportFormat.toUpperCase();
    }
    if (jpgQualityRow) jpgQualityRow.style.display = exportFormat === 'jpg' ? 'flex' : 'none';
    if (formatHintText) {
      formatHintText.textContent = isMultiPageImageExport
        ? `PDF ${doc.pages.length} halaman akan diekspor sebagai arsip ZIP berisi berkas ${exportFormat.toUpperCase()} per halaman.`
        : (FORMAT_HINTS[exportFormat] || FORMAT_HINTS.png);
    }
  };

  window.addEventListener('tandain:doc-changed', updateFormatUI);

  formatBtns.forEach(btn => {
    btn.setAttribute('aria-pressed', String(btn.classList.contains('active')));
    btn.addEventListener('click', () => {
      formatBtns.forEach(b => {
        b.classList.remove('active');
        b.setAttribute('aria-pressed', 'false');
      });
      btn.classList.add('active');
      btn.setAttribute('aria-pressed', 'true');
      exportFormat = btn.getAttribute('data-format') || 'png';
      updateFormatUI();
    });
  });

  qualityBtns.forEach(btn => {
    btn.setAttribute('aria-pressed', String(btn.classList.contains('active')));
    btn.addEventListener('click', () => {
      qualityBtns.forEach(b => {
        b.classList.remove('active');
        b.setAttribute('aria-pressed', 'false');
      });
      btn.classList.add('active');
      btn.setAttribute('aria-pressed', 'true');
      jpgQuality = parseFloat(btn.getAttribute('data-quality')) || 0.92;
    });
  });

  async function runExportWithOverlay(doc, subtext, buttons, taskFn) {
    buttons.forEach(b => { if (b) b.disabled = true; });
    const isHeavyExport = Boolean(doc.isPdf || exportFormat === 'pdf');
    let overlayTimer = null;

    if (isHeavyExport) {
      showProcessingOverlay('Menyiapkan Dokumen', subtext);
    } else {
      overlayTimer = setTimeout(() => {
        showProcessingOverlay('Menyiapkan Dokumen', subtext);
      }, 180);
    }

    try {
      await taskFn();
    } finally {
      if (overlayTimer) clearTimeout(overlayTimer);
      hideProcessingOverlay();
      buttons.forEach(b => { if (b) b.disabled = false; });
    }
  }

  async function executeDownload() {
    const { loadedDocuments, activeDocIndex, redactionManager, watermarkSettings } = getState();
    const doc = loadedDocuments[activeDocIndex];
    if (!doc) return;

    await runExportWithOverlay(doc, `Merender ${doc.name}...`, [btnDownload, btnDownloadTop], async () => {
      try {
        const { blob, filename } = await exportDocument(doc, redactionManager, watermarkSettings, exportFormat, undefined, { jpgQuality });
        triggerDownload(blob, filename);
        showToast(`Tersimpan: ${filename}`);
      } catch (err) {
        console.error(err);
        showToast('Gagal memproses dokumen.');
      }
    });
  }

  async function executeShare() {
    const { loadedDocuments, activeDocIndex, redactionManager, watermarkSettings } = getState();
    const doc = loadedDocuments[activeDocIndex];
    if (!doc) return;

    await runExportWithOverlay(doc, `Memproses ${doc.name}...`, [btnShare], async () => {
      try {
        const { blob, filename } = await exportDocument(doc, redactionManager, watermarkSettings, exportFormat, undefined, { jpgQuality });
        hideProcessingOverlay();
        const file = new File([blob], filename, { type: blob.type || 'application/octet-stream' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({ files: [file], title: filename });
        } else {
          triggerDownload(blob, filename);
          showToast(`Tersimpan: ${filename}`);
        }
      } catch (err) {
        if (err?.name !== 'AbortError') {
          console.error(err);
          showToast('Gagal membagikan dokumen.');
        }
      }
    });
  }

  btnDownload?.addEventListener('click', executeDownload);
  btnDownloadTop?.addEventListener('click', executeDownload);
  btnShare?.addEventListener('click', executeShare);

  async function executeBatchZip() {
    const { loadedDocuments, redactionManager, watermarkSettings } = getState();
    if (loadedDocuments.length === 0) return;

    if (btnBatchZip) btnBatchZip.disabled = true;
    if (btnBatchZipCompact) btnBatchZipCompact.disabled = true;
    const progressBox = document.getElementById('exportProgressBox');
    const progressBar = document.getElementById('exportProgressBar');
    const progressText = document.getElementById('exportProgressText');
    const progressPercent = document.getElementById('exportProgressPercent');

    if (progressBox) progressBox.style.display = 'block';
    showProcessingOverlay('Membuat Arsip ZIP', `Memproses ${loadedDocuments.length} dokumen...`, 0);

    try {
      const zipBlob = await exportBatchAsZip(
        loadedDocuments,
        redactionManager,
        watermarkSettings,
        exportFormat,
        (text, percent) => {
          if (progressText) progressText.textContent = text;
          if (progressPercent) progressPercent.textContent = `${percent}%`;
          if (progressBar) progressBar.style.width = `${percent}%`;
          updateProcessingOverlay(text, percent);
        },
        { jpgQuality }
      );

      triggerDownload(zipBlob, `tandain_dokumen_${Date.now()}.zip`);
      showToast('Semua dokumen berhasil diunduh dalam ZIP.');
    } catch (err) {
      console.error(err);
      showToast('Gagal membuat arsip ZIP.');
    } finally {
      hideProcessingOverlay();
      if (btnBatchZip) btnBatchZip.disabled = false;
      if (btnBatchZipCompact) btnBatchZipCompact.disabled = false;
      setTimeout(() => {
        if (progressBox) progressBox.style.display = 'none';
      }, 3000);
    }
  }

  btnBatchZip?.addEventListener('click', executeBatchZip);
  btnBatchZipCompact?.addEventListener('click', executeBatchZip);
}
