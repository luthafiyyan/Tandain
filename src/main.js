/**
 * main.js
 * Titik masuk utama aplikasi Tandain dengan desain iOS / macOS modern:
 * Bersih, tenang, presisi, dan mengikuti prinsip Apple Human Interface Guidelines.
 */

import './styles/main.css';
import { initTheme, toggleTheme } from './ui/theme.js';
import { getSavedPresets, saveCustomPreset, deleteCustomPreset } from './ui/presets.js';
import { showToast } from './ui/toast.js';
import { createDummyKtpBitmap } from './ui/sampleDoc.js';
import { renderSidebarDocuments } from './ui/sidebar.js';
import { DEFAULT_WATERMARK_SETTINGS, getTodayFormatted } from './core/watermark.js';
import { RedactionManager } from './core/redact.js';
import { DocumentPreview } from './ui/preview.js';
import { loadDocument } from './core/loader.js';
import { exportDocument, exportBatchAsZip, triggerDownload } from './core/exporter.js';
import { fullMemoryCleanup } from './core/cleanup.js';

// ==========================================
// STATE APLIKASI (Hanya hidup di RAM)
// ==========================================
let loadedDocuments = [];
let activeDocIndex = 0;
let watermarkSettings = {
  ...DEFAULT_WATERMARK_SETTINGS,
  color: '#C8372D'
};
let redactionManager = new RedactionManager();
let exportFormat = 'png';
let jpgQuality = 0.92;
let preview = null;
let currentZoom = 1.0;

function clearActivePresetHighlight() {
  document.querySelectorAll('.preset-chip-wrap').forEach(w => {
    w.classList.remove('active');
    w.querySelector('.preset-chip-btn')?.setAttribute('aria-pressed', 'false');
  });
}

function updateTiledControlsVisibility(pattern) {
  const tiledControls = document.getElementById('tiledOnlyControls');
  if (tiledControls) {
    tiledControls.style.display = pattern === 'tiled' ? 'block' : 'none';
  }
}

// ==========================================
// INISIALISASI
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
  initTheme();
  document.getElementById('btnToggleTheme')?.addEventListener('click', toggleTheme);

  // Setup Popover Privasi
  setupOfflinePopover();

  // Setup Canvas Preview
  const previewCanvas = document.getElementById('previewCanvas');
  const canvasViewport = document.getElementById('canvasViewport');
  preview = new DocumentPreview(previewCanvas, canvasViewport);

  preview.onSelectionChange = (selectedBox) => {
    const floatBar = document.getElementById('redactFloatBar');
    if (floatBar) {
      floatBar.style.display = selectedBox ? 'flex' : 'none';
    }
    updateSensorList();
    updateUndoRedoButtons();
  };

  setupFileInputs();
  setupStageToolbar();
  setupControlPanel();
  setupToolbarModes();
  setupResetModal();
  setupKeyboardShortcuts();

  // Mobile Bottom Sheet Detent Toggle (Tap & Touch Swipe)
  const drawerHandle = document.querySelector('.mobile-drawer-handle');
  const inspector = document.getElementById('inspectorPanel');
  drawerHandle?.addEventListener('click', () => {
    inspector?.classList.toggle('expanded');
    setTimeout(() => preview?.render(), 320);
  });

  let touchStartY = 0;
  drawerHandle?.addEventListener('touchstart', (e) => {
    touchStartY = e.touches[0].clientY;
  }, { passive: true });
  drawerHandle?.addEventListener('touchend', (e) => {
    const touchEndY = e.changedTouches[0].clientY;
    const diff = touchStartY - touchEndY;
    if (diff > 25) {
      inspector?.classList.add('expanded');
      setTimeout(() => preview?.render(), 320);
    } else if (diff < -25) {
      inspector?.classList.remove('expanded');
      setTimeout(() => preview?.render(), 320);
    }
  }, { passive: true });
});

// ==========================================
// POPOVER PRIVASI TUNGGAL
// ==========================================
function setupOfflinePopover() {
  const chip = document.getElementById('btnOfflineChip');
  const popover = document.getElementById('offlinePopover');
  if (!chip || !popover) return;

  chip.addEventListener('click', (e) => {
    e.stopPropagation();
    const isVis = popover.classList.toggle('visible');
    chip.setAttribute('aria-expanded', String(isVis));
  });

  document.addEventListener('click', (e) => {
    if (!popover.contains(e.target) && e.target !== chip) {
      popover.classList.remove('visible');
      chip.setAttribute('aria-expanded', 'false');
    }
  });
}

// ==========================================
// MODAL ALERT KONFIRMASI ATUR ULANG (RESET)
// ==========================================
function setupResetModal() {
  const modal = document.getElementById('resetModal');
  const btnTrigger = document.getElementById('btnResetApp');
  const btnCancel = document.getElementById('btnCancelReset');
  const btnConfirm = document.getElementById('btnConfirmReset');

  btnTrigger?.addEventListener('click', () => {
    if (modal) {
      modal.style.display = 'flex';
      btnCancel?.focus();
    }
  });

  btnCancel?.addEventListener('click', () => {
    if (modal) modal.style.display = 'none';
  });

  modal?.addEventListener('click', (e) => {
    if (e.target === modal) modal.style.display = 'none';
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modal && modal.style.display === 'flex') {
      modal.style.display = 'none';
    }
  });

  btnConfirm?.addEventListener('click', () => {
    if (modal) modal.style.display = 'none';
    resetAll();
  });
}

// ==========================================
// INPUT FILE & DROPZONE
// ==========================================
function setupFileInputs() {
  const dropzoneCard = document.getElementById('dropzoneCard');
  const fileInput = document.getElementById('fileInput');
  const btnBrowse = document.getElementById('btnBrowseFile');
  const btnSample = document.getElementById('btnSampleDoc');
  const btnAddMore = document.getElementById('btnAddMoreDocs');
  const btnAddMoreCompact = document.getElementById('btnAddMoreDocsCompact');

  btnBrowse?.addEventListener('click', (e) => {
    e.stopPropagation();
    fileInput?.click();
  });

  btnAddMore?.addEventListener('click', () => fileInput?.click());
  btnAddMoreCompact?.addEventListener('click', () => fileInput?.click());

  dropzoneCard?.addEventListener('click', (e) => {
    if (e.target !== btnBrowse && e.target !== btnSample) {
      fileInput?.click();
    }
  });

  dropzoneCard?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      fileInput?.click();
    }
  });

  ['dragenter', 'dragover'].forEach(name => {
    dropzoneCard?.addEventListener(name, (e) => {
      e.preventDefault();
      e.stopPropagation();
      dropzoneCard.classList.add('drag-over');
    });
  });

  ['dragleave', 'drop'].forEach(name => {
    dropzoneCard?.addEventListener(name, (e) => {
      e.preventDefault();
      e.stopPropagation();
      dropzoneCard.classList.remove('drag-over');
    });
  });

  dropzoneCard?.addEventListener('drop', (e) => {
    const dt = e.dataTransfer;
    const files = dt ? Array.from(dt.files) : [];
    if (files.length > 0) handleFiles(files);
  });

  fileInput?.addEventListener('change', (e) => {
    const files = e.target.files ? Array.from(e.target.files) : [];
    if (files.length > 0) handleFiles(files);
    e.target.value = '';
  });

  btnSample?.addEventListener('click', async (e) => {
    e.stopPropagation();
    try {
      showToast('Memuat contoh dokumen...');
      const sampleBitmap = await createDummyKtpBitmap();
      const sampleDoc = {
        id: 'doc_sample_ktp',
        name: 'Contoh_KTP_Indonesia.png',
        size: 512000,
        type: 'image',
        isPdf: false,
        width: sampleBitmap.width,
        height: sampleBitmap.height,
        bitmap: sampleBitmap,
        pages: [{ pageNumber: 1, width: sampleBitmap.width, height: sampleBitmap.height, bitmap: sampleBitmap }],
        activePageIndex: 0
      };

      loadedDocuments = [sampleDoc];
      activeDocIndex = 0;
      showWorkspaceView();
      showToast('Contoh dokumen siap.');
    } catch (err) {
      console.error(err);
      showToast('Gagal membuat contoh dokumen.');
    }
  });
}

const SUPPORTED_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp', '.pdf'];
const SUPPORTED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
const MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024; // 50 MB

function isFileSupported(file) {
  const name = (file.name || '').toLowerCase();
  const hasValidExt = SUPPORTED_EXTENSIONS.some(ext => name.endsWith(ext));
  const hasValidMime = file.type ? SUPPORTED_MIME_TYPES.includes(file.type) : hasValidExt;
  return hasValidExt || hasValidMime;
}

function showProcessingOverlay(title, subtext = 'Memproses di perangkatmu...', percent = null) {
  const overlay = document.getElementById('processingOverlay');
  if (!overlay) return;
  const titleEl = document.getElementById('processingTitle');
  const subEl = document.getElementById('processingSubtext');
  const indeterminateWrap = document.getElementById('processingIndeterminate');
  const progressWrap = document.getElementById('processingProgressWrap');
  const progressBar = document.getElementById('processingProgressBar');
  const progressPct = document.getElementById('processingProgressPercent');

  if (titleEl && title) titleEl.textContent = title;
  if (subEl && subtext !== undefined) subEl.textContent = subtext;

  if (progressWrap && progressBar && progressPct) {
    if (typeof percent === 'number') {
      const clamped = Math.max(0, Math.min(100, Math.round(percent)));
      if (indeterminateWrap) indeterminateWrap.style.display = 'none';
      progressWrap.style.display = 'flex';
      progressBar.style.width = `${clamped}%`;
      progressPct.textContent = `${clamped}%`;
    } else {
      if (indeterminateWrap) indeterminateWrap.style.display = 'block';
      progressWrap.style.display = 'none';
      progressBar.style.width = '0%';
      progressPct.textContent = '0%';
    }
  }

  overlay.style.display = 'flex';
}

function updateProcessingOverlay(subtext, percent = null) {
  const subEl = document.getElementById('processingSubtext');
  const indeterminateWrap = document.getElementById('processingIndeterminate');
  const progressWrap = document.getElementById('processingProgressWrap');
  const progressBar = document.getElementById('processingProgressBar');
  const progressPct = document.getElementById('processingProgressPercent');

  if (subEl && subtext) subEl.textContent = subtext;
  if (progressWrap && progressBar && progressPct && typeof percent === 'number') {
    const clamped = Math.max(0, Math.min(100, Math.round(percent)));
    if (indeterminateWrap) indeterminateWrap.style.display = 'none';
    progressWrap.style.display = 'flex';
    progressBar.style.width = `${clamped}%`;
    progressPct.textContent = `${clamped}%`;
  }
}

function hideProcessingOverlay() {
  const overlay = document.getElementById('processingOverlay');
  if (overlay) overlay.style.display = 'none';
}

async function handleFiles(files) {
  const validFiles = [];
  for (const file of files) {
    if (!isFileSupported(file)) {
      showToast(`Format tidak didukung: ${file.name}. Gunakan JPG, PNG, WEBP, atau PDF.`);
      continue;
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      showToast(`Berkas terlalu besar (${file.name}). Maksimal 50 MB.`);
      continue;
    }
    validFiles.push(file);
  }

  if (validFiles.length === 0) return;

  const isHeavyLoad = validFiles.some(
    (f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf') || f.size > 3 * 1024 * 1024
  ) || validFiles.length > 1;

  let loadOverlayTimer = null;
  let overlayShown = false;
  if (isHeavyLoad) {
    showProcessingOverlay('Membaca Dokumen', `Memuat ${validFiles.length} berkas...`);
    overlayShown = true;
  } else {
    loadOverlayTimer = setTimeout(() => {
      showProcessingOverlay('Membaca Dokumen', `Memuat ${validFiles[0].name}...`);
      overlayShown = true;
    }, 180);
  }

  const newDocs = [];
  try {
    for (let idx = 0; idx < validFiles.length; idx++) {
      const file = validFiles[idx];
      if (overlayShown) {
        updateProcessingOverlay(
          validFiles.length > 1 ? `Memuat ${idx + 1}/${validFiles.length}: ${file.name}` : `Memuat ${file.name}...`
        );
      }
      try {
        const doc = await loadDocument(file, (statusText) => {
          if (overlayShown) {
            updateProcessingOverlay(statusText);
          } else if (statusText.includes('halaman')) {
            showProcessingOverlay('Membaca PDF', statusText);
            overlayShown = true;
          }
        });
        newDocs.push(doc);
      } catch (err) {
        console.error('Gagal membaca:', file.name, err);
        const msg = String(err?.message || '').toLowerCase();
        if (msg.includes('password')) {
          showToast(`PDF "${file.name}" dilindungi kata sandi.`);
        } else if (msg.includes('maksimal') && msg.includes('halaman')) {
          showToast(err.message);
        } else {
          showToast(`Gagal membaca ${file.name}. Pastikan berkas tidak rusak.`);
        }
      }
    }
  } finally {
    if (loadOverlayTimer) clearTimeout(loadOverlayTimer);
    if (overlayShown) hideProcessingOverlay();
  }

  if (newDocs.length === 0) return;

  const previousCount = loadedDocuments.length;
  loadedDocuments = [...loadedDocuments, ...newDocs];
  activeDocIndex = previousCount;
  showWorkspaceView();
  showToast(`${newDocs.length} dokumen siap ditandai.`);
}

function showWorkspaceView() {
  const workspace = document.getElementById('appWorkspace');
  const dropzoneCard = document.getElementById('dropzoneCard');
  const previewArea = document.getElementById('previewArea');
  const btnDownload = document.getElementById('btnDownloadActive');
  const btnDownloadTop = document.getElementById('btnDownloadActiveTop');
  const btnShare = document.getElementById('btnShareActive');

  workspace?.classList.remove('is-empty');
  if (dropzoneCard) dropzoneCard.style.display = 'none';
  if (previewArea) previewArea.style.display = 'flex';
  if (btnDownload) btnDownload.disabled = false;
  if (btnDownloadTop) btnDownloadTop.disabled = false;
  if (btnShare) btnShare.disabled = false;

  updateSidebarList();
  updateActiveDocView();
}

// ==========================================
// SIDEBAR DAFTAR DOKUMEN (FINDER STYLE)
// ==========================================
function updateSidebarList() {
  renderSidebarDocuments({
    loadedDocuments,
    activeDocIndex,
    onSelectDoc: (idx) => {
      activeDocIndex = idx;
      updateSidebarList();
      updateActiveDocView();
    },
    onRemoveDoc: (idx) => removeDocAt(idx)
  });
}

function removeDocAt(idx) {
  if (idx < 0 || idx >= loadedDocuments.length) return;
  const doc = loadedDocuments[idx];
  fullMemoryCleanup([doc], []);
  loadedDocuments.splice(idx, 1);

  if (loadedDocuments.length === 0) {
    resetAll();
    return;
  }

  if (idx < activeDocIndex) {
    activeDocIndex--;
  } else if (activeDocIndex >= loadedDocuments.length) {
    activeDocIndex = loadedDocuments.length - 1;
  }
  updateSidebarList();
  updateActiveDocView();
}

function updateActiveDocView() {
  const doc = loadedDocuments[activeDocIndex];
  if (!doc) return;

  const page = doc.pages[doc.activePageIndex];
  const fileKey = `${doc.id}_p${doc.activePageIndex}`;

  // Nama file di panel unduh
  const docNameLabel = document.getElementById('activeDocName');
  if (docNameLabel) docNameLabel.textContent = doc.name;

  // Navigasi PDF Multi-halaman
  const pdfPageNav = document.getElementById('pdfPageNav');
  const pageNavIndicator = document.getElementById('pageNavIndicator');
  const btnPrevPage = document.getElementById('btnPrevPage');
  const btnNextPage = document.getElementById('btnNextPage');

  if (doc.pages.length > 1) {
    if (pdfPageNav) pdfPageNav.style.display = 'flex';
    if (pageNavIndicator) pageNavIndicator.textContent = `Hal ${doc.activePageIndex + 1} dari ${doc.pages.length}`;
    if (btnPrevPage) btnPrevPage.disabled = doc.activePageIndex <= 0;
    if (btnNextPage) btnNextPage.disabled = doc.activePageIndex >= doc.pages.length - 1;
  } else {
    if (pdfPageNav) pdfPageNav.style.display = 'none';
  }

  preview.setDocumentPage(page, fileKey, redactionManager, watermarkSettings);
  updateSensorList();
  updateUndoRedoButtons();
}

// ==========================================
// TOOLBAR ATAS: MODE WATERMARK VS SENSOR
// ==========================================
function setupToolbarModes() {
  const tabWatermark = document.getElementById('tabModeWatermark');
  const tabSensor = document.getElementById('tabModeSensor');
  const watermarkGroup = document.getElementById('watermarkControlsGroup');
  const sensorGroup = document.getElementById('sensorControlsGroup');
  const exportGroup = document.getElementById('exportControlsGroup');
  const checkSensor = document.getElementById('checkSensorMode');
  const btnToggleStageSensor = document.getElementById('btnToggleStageSensor');

  // Mobile Tabs
  const mTabWatermark = document.getElementById('mTabWatermark');
  const mTabSensor = document.getElementById('mTabSensor');
  const mTabUnduh = document.getElementById('mTabUnduh');

  function activateMode(mode) {
    const isWatermark = mode === 'watermark';
    const isSensor = mode === 'sensor';
    const isUnduh = mode === 'unduh';
    const isMobile = window.innerWidth <= 767;

    [tabWatermark, tabSensor].forEach(t => t?.classList.remove('active'));
    [mTabWatermark, mTabSensor, mTabUnduh].forEach(t => t?.classList.remove('active'));

    if (btnToggleStageSensor) {
      btnToggleStageSensor.classList.toggle('active', isSensor);
      btnToggleStageSensor.setAttribute('aria-pressed', String(isSensor));
    }

    if (isWatermark) {
      tabWatermark?.classList.add('active');
      mTabWatermark?.classList.add('active');
      if (watermarkGroup) watermarkGroup.style.display = 'block';
      if (sensorGroup) sensorGroup.style.display = 'none';
      if (exportGroup) exportGroup.style.display = isMobile ? 'none' : 'block';
      preview?.setRedactionMode(false);
      if (checkSensor) checkSensor.checked = false;
    } else if (isSensor) {
      tabSensor?.classList.add('active');
      mTabSensor?.classList.add('active');
      if (watermarkGroup) watermarkGroup.style.display = 'none';
      if (sensorGroup) sensorGroup.style.display = 'block';
      if (exportGroup) exportGroup.style.display = isMobile ? 'none' : 'block';
      preview?.setRedactionMode(true);
      if (checkSensor) checkSensor.checked = true;
    } else if (isUnduh) {
      mTabUnduh?.classList.add('active');
      if (watermarkGroup) watermarkGroup.style.display = 'none';
      if (sensorGroup) sensorGroup.style.display = 'none';
      if (exportGroup) exportGroup.style.display = 'block';
    }
  }

  window.addEventListener('resize', () => {
    const isMobile = window.innerWidth <= 767;
    if (!isMobile) {
      if (exportGroup) exportGroup.style.display = 'block';
      if (mTabUnduh?.classList.contains('active')) {
        activateMode('watermark');
      }
    }
  });

  tabWatermark?.addEventListener('click', () => activateMode('watermark'));
  tabSensor?.addEventListener('click', () => activateMode('sensor'));

  btnToggleStageSensor?.addEventListener('click', () => {
    const isCurrentlySensor = preview?.isRedactionMode;
    activateMode(isCurrentlySensor ? 'watermark' : 'sensor');
  });

  mTabWatermark?.addEventListener('click', () => activateMode('watermark'));
  mTabSensor?.addEventListener('click', () => activateMode('sensor'));
  mTabUnduh?.addEventListener('click', () => activateMode('unduh'));

  checkSensor?.addEventListener('change', (e) => {
    activateMode(e.target.checked ? 'sensor' : 'watermark');
  });
}

// ==========================================
// STAGE TOOLBAR (VIEW, UNDO, ZOOM)
// ==========================================
function setupStageToolbar() {
  const btnAfter = document.getElementById('btnViewAfter');
  const btnBefore = document.getElementById('btnViewBefore');
  const btnSplit = document.getElementById('btnViewSplit');
  const btnDeleteSelectedBox = document.getElementById('btnDeleteSelectedBox');
  const btnPrevPage = document.getElementById('btnPrevPage');
  const btnNextPage = document.getElementById('btnNextPage');
  const btnUndo = document.getElementById('btnUndo');
  const btnRedo = document.getElementById('btnRedo');
  const btnZoomIn = document.getElementById('btnZoomIn');
  const btnZoomOut = document.getElementById('btnZoomOut');

  function setSegActive(btn) {
    [btnAfter, btnBefore, btnSplit].forEach(b => {
      b?.classList.remove('active');
      b?.setAttribute('aria-selected', 'false');
    });
    btn?.classList.add('active');
    btn?.setAttribute('aria-selected', 'true');
  }

  btnAfter?.addEventListener('click', () => {
    setSegActive(btnAfter);
    preview.setViewMode('after');
  });

  btnBefore?.addEventListener('click', () => {
    setSegActive(btnBefore);
    preview.setViewMode('before');
  });

  btnSplit?.addEventListener('click', () => {
    setSegActive(btnSplit);
    preview.setViewMode('split');
  });

  btnDeleteSelectedBox?.addEventListener('click', deleteActiveRedactionBox);

  btnPrevPage?.addEventListener('click', () => {
    const doc = loadedDocuments[activeDocIndex];
    if (doc && doc.activePageIndex > 0) {
      doc.activePageIndex--;
      updateActiveDocView();
    }
  });

  btnNextPage?.addEventListener('click', () => {
    const doc = loadedDocuments[activeDocIndex];
    if (doc && doc.activePageIndex < doc.pages.length - 1) {
      doc.activePageIndex++;
      updateActiveDocView();
    }
  });

  btnUndo?.addEventListener('click', () => {
    const doc = loadedDocuments[activeDocIndex];
    if (doc) {
      const fileKey = `${doc.id}_p${doc.activePageIndex}`;
      if (redactionManager.undo(fileKey)) {
        preview.render();
        updateSensorList();
        updateUndoRedoButtons();
      }
    }
  });

  btnRedo?.addEventListener('click', () => {
    const doc = loadedDocuments[activeDocIndex];
    if (doc) {
      const fileKey = `${doc.id}_p${doc.activePageIndex}`;
      if (redactionManager.redo(fileKey)) {
        preview.render();
        updateSensorList();
        updateUndoRedoButtons();
      }
    }
  });

  const btnZoomReset = document.getElementById('btnZoomReset');
  const updateZoomLabel = () => {
    if (btnZoomReset) btnZoomReset.textContent = `${Math.round(currentZoom * 100)}%`;
  };

  btnZoomIn?.addEventListener('click', () => {
    currentZoom = Math.min(2.5, Math.round((currentZoom + 0.2) * 10) / 10);
    preview.setZoom(currentZoom);
    updateZoomLabel();
  });

  btnZoomOut?.addEventListener('click', () => {
    currentZoom = Math.max(0.6, Math.round((currentZoom - 0.2) * 10) / 10);
    preview.setZoom(currentZoom);
    updateZoomLabel();
  });

  btnZoomReset?.addEventListener('click', () => {
    currentZoom = 1.0;
    preview.setZoom(currentZoom);
    updateZoomLabel();
  });

  const btnClearAllBoxes = document.getElementById('btnClearAllBoxes');
  btnClearAllBoxes?.addEventListener('click', () => {
    const doc = loadedDocuments[activeDocIndex];
    if (!doc) return;
    const fileKey = `${doc.id}_p${doc.activePageIndex}`;
    redactionManager.clearAllBoxes(fileKey);
    preview.render();
    preview.onSelectionChange(null);
    updateSensorList();
    updateUndoRedoButtons();
    showToast('Semua kotak sensor dihapus.');
  });
}

function deleteActiveRedactionBox() {
  const doc = loadedDocuments[activeDocIndex];
  if (doc) {
    const fileKey = `${doc.id}_p${doc.activePageIndex}`;
    const deleted = redactionManager.deleteSelectedBox(fileKey);
    if (deleted) {
      preview.render();
      preview.onSelectionChange(null);
      updateSensorList();
      updateUndoRedoButtons();
      showToast('Kotak sensor dihapus.');
    }
  }
}

function updateUndoRedoButtons() {
  const btnUndo = document.getElementById('btnUndo');
  const btnRedo = document.getElementById('btnRedo');
  const doc = loadedDocuments[activeDocIndex];
  if (!doc) return;

  const fileKey = `${doc.id}_p${doc.activePageIndex}`;
  if (btnUndo) btnUndo.disabled = !redactionManager.canUndo(fileKey);
  if (btnRedo) btnRedo.disabled = !redactionManager.canRedo(fileKey);
}

function updateSensorList() {
  const doc = loadedDocuments[activeDocIndex];
  const listTable = document.getElementById('sensorChips');
  const emptyState = document.getElementById('sensorBoxListEmpty');
  const btnClearAll = document.getElementById('btnClearAllBoxes');
  if (!doc || !listTable) return;

  const fileKey = `${doc.id}_p${doc.activePageIndex}`;
  const boxes = redactionManager.getBoxes(fileKey);

  if (btnClearAll) btnClearAll.style.display = boxes.length > 0 ? 'inline-block' : 'none';

  if (boxes.length === 0) {
    if (emptyState) emptyState.style.display = 'flex';
    listTable.innerHTML = '';
    return;
  }

  if (emptyState) emptyState.style.display = 'none';
  listTable.innerHTML = '';

  boxes.forEach((b, i) => {
    const isSel = b.id === redactionManager.selectedBoxId;
    const row = document.createElement('div');
    row.className = `sensor-row-item ${isSel ? 'active' : ''}`;
    row.innerHTML = `
      <span>Kotak ${i + 1}</span>
      <button class="btn-row-del" title="Hapus kotak">Hapus</button>
    `;

    row.addEventListener('click', (e) => {
      if (e.target.classList.contains('btn-row-del')) return;
      redactionManager.selectedBoxId = b.id;
      preview.render();
      preview.onSelectionChange(b);
    });

    row.querySelector('.btn-row-del')?.addEventListener('click', (e) => {
      e.stopPropagation();
      redactionManager.selectedBoxId = b.id;
      redactionManager.deleteSelectedBox(fileKey);
      preview.render();
      preview.onSelectionChange(null);
      updateSensorList();
      updateUndoRedoButtons();
    });

    listTable.appendChild(row);
  });
}

// ==========================================
// KEYBOARD SHORTCUTS
// ==========================================
function setupKeyboardShortcuts() {
  window.addEventListener('keydown', (e) => {
    if (['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return;

    if ((e.key === 'Delete' || e.key === 'Backspace') && redactionManager.selectedBoxId) {
      e.preventDefault();
      deleteActiveRedactionBox();
    }

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      const doc = loadedDocuments[activeDocIndex];
      if (doc) {
        const fileKey = `${doc.id}_p${doc.activePageIndex}`;
        if (e.shiftKey) {
          if (redactionManager.redo(fileKey)) {
            preview.render();
            updateSensorList();
            updateUndoRedoButtons();
          }
        } else {
          if (redactionManager.undo(fileKey)) {
            preview.render();
            updateSensorList();
            updateUndoRedoButtons();
          }
        }
      }
    }
  });
}

// ==========================================
// CONTROL PANEL (WATERMARK & LANJUTAN)
// ==========================================
function setupControlPanel() {
  const inputText = document.getElementById('inputWatermarkText');
  const btnInsertDate = document.getElementById('btnInsertDate');
  const btnClearText = document.getElementById('btnClearText');
  const sliderFontSize = document.getElementById('sliderFontSize');
  const valFontSizeLabel = document.getElementById('valFontSizeLabel');
  const sliderOpacity = document.getElementById('sliderOpacity');
  const valOpacityLabel = document.getElementById('valOpacityLabel');

  renderPresetChips();

  // Terapkan preset pertama secara default agar sinkron 100%
  const presets = getSavedPresets();
  if (presets.length > 0) {
    applyPresetSettings(presets[0].settings);
  } else {
    if (inputText) inputText.value = watermarkSettings.text;
  }

  const inputPurpose = document.getElementById('inputPurpose');

  inputPurpose?.addEventListener('input', (e) => {
    const raw = e.target.value.trim();
    if (!raw) return;
    const formatted = `HANYA UNTUK ${raw.toUpperCase()} - ${getTodayFormatted()}`;
    if (inputText) inputText.value = formatted;
    watermarkSettings.text = formatted;
    clearActivePresetHighlight();
    preview.setWatermarkSettings(watermarkSettings);
  });

  inputText?.addEventListener('input', (e) => {
    watermarkSettings.text = e.target.value;
    if (inputPurpose) inputPurpose.value = '';
    clearActivePresetHighlight();
    preview.setWatermarkSettings(watermarkSettings);
  });

  // Tombol "+ Tanggal hari ini"
  btnInsertDate?.addEventListener('click', () => {
    const today = getTodayFormatted();
    if (inputText) {
      const current = inputText.value.trim();
      if (current.includes(today)) return;
      inputText.value = current ? `${current} - ${today}` : today;
      watermarkSettings.text = inputText.value;
      clearActivePresetHighlight();
      preview.setWatermarkSettings(watermarkSettings);
    }
  });

  // Tombol "Bersihkan" teks
  btnClearText?.addEventListener('click', () => {
    if (inputText) {
      inputText.value = '';
      if (inputPurpose) inputPurpose.value = '';
      watermarkSettings.text = '';
      clearActivePresetHighlight();
      preview.setWatermarkSettings(watermarkSettings);
      inputText.focus();
    }
  });

  // Slider Ukuran Teks
  sliderFontSize?.addEventListener('input', (e) => {
    const val = parseFloat(e.target.value) || 3.2;
    watermarkSettings.fontSizePercent = val;
    if (valFontSizeLabel) valFontSizeLabel.textContent = `${val.toFixed(1)}%`;
    clearActivePresetHighlight();
    preview.setWatermarkSettings(watermarkSettings);
  });

  // Slider Kepekatan (Opacity)
  sliderOpacity?.addEventListener('input', (e) => {
    const pct = parseInt(e.target.value, 10) || 32;
    watermarkSettings.opacity = pct / 100;
    if (valOpacityLabel) valOpacityLabel.textContent = `${pct}%`;
    clearActivePresetHighlight();
    preview.setWatermarkSettings(watermarkSettings);
  });

  // Toggle Pola (Penuh | Silang | Tengah)
  const patternBtns = document.querySelectorAll('.pattern-toggle-btn');
  patternBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      patternBtns.forEach(b => {
        b.classList.remove('active');
        b.setAttribute('aria-pressed', 'false');
      });
      btn.classList.add('active');
      btn.setAttribute('aria-pressed', 'true');
      const pattern = btn.getAttribute('data-pattern') || 'tiled';
      watermarkSettings.pattern = pattern;
      updateTiledControlsVisibility(pattern);
      clearActivePresetHighlight();
      preview.setWatermarkSettings(watermarkSettings);
    });
  });

  // Disclosure Pengaturan Lanjutan
  const btnAccordion = document.getElementById('btnToggleAccordion');
  const accordionContent = document.getElementById('accordionContent');
  const accordionArrow = document.getElementById('accordionArrow');

  btnAccordion?.addEventListener('click', () => {
    const isExpanded = accordionContent?.style.display !== 'none';
    if (accordionContent) accordionContent.style.display = isExpanded ? 'none' : 'flex';
    accordionArrow?.classList.toggle('open', !isExpanded);
    btnAccordion.setAttribute('aria-expanded', String(!isExpanded));
  });

  setupAdvancedSliders();
  setupDownloadControls();
}

function renderPresetChips(activeId = null) {
  const container = document.getElementById('presetChipsContainer');
  if (!container) return;

  const presets = getSavedPresets();
  container.innerHTML = '';

  presets.forEach((p, idx) => {
    const isActive = activeId ? p.id === activeId : idx === 0;
    const wrap = document.createElement('div');
    wrap.className = `preset-chip-wrap ${isActive ? 'active' : ''}`;

    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'preset-chip-btn';
    chip.textContent = p.name;
    chip.setAttribute('aria-pressed', String(isActive));

    chip.addEventListener('click', () => {
      document.querySelectorAll('.preset-chip-wrap').forEach(w => {
        w.classList.remove('active');
        w.querySelector('.preset-chip-btn')?.setAttribute('aria-pressed', 'false');
      });
      wrap.classList.add('active');
      chip.setAttribute('aria-pressed', 'true');
      applyPresetSettings(p.settings);
    });

    wrap.appendChild(chip);

    if (p.isCustom) {
      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'preset-chip-del';
      delBtn.setAttribute('title', `Hapus preset ${p.name}`);
      delBtn.setAttribute('aria-label', `Hapus preset ${p.name}`);
      delBtn.innerHTML = '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12"/></svg>';
      delBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (deleteCustomPreset(p.id)) {
          renderPresetChips();
          showToast(`Preset "${p.name}" dihapus.`);
        }
      });
      wrap.appendChild(delBtn);
    }

    container.appendChild(wrap);
  });
}

function applyPresetSettings(newSettings) {
  watermarkSettings = { ...watermarkSettings, ...newSettings };

  const inputText = document.getElementById('inputWatermarkText');
  const sliderFontSize = document.getElementById('sliderFontSize');
  const valFontSizeLabel = document.getElementById('valFontSizeLabel');
  const sliderOpacity = document.getElementById('sliderOpacity');
  const valOpacityLabel = document.getElementById('valOpacityLabel');
  const sliderAngle = document.getElementById('sliderAngle');
  const sliderSpacingX = document.getElementById('sliderSpacingX');
  const sliderSpacingY = document.getElementById('sliderSpacingY');
  const sliderJitter = document.getElementById('sliderJitter');
  const checkStagger = document.getElementById('checkStagger');
  const checkOutline = document.getElementById('checkOutline');
  const checkSecurityMesh = document.getElementById('checkSecurityMesh');
  const checkDynamicJitter = document.getElementById('checkDynamicJitter');
  const checkExtraProtection = document.getElementById('checkExtraProtection');
  const customInk = document.getElementById('customColorPicker');

  if (inputText) inputText.value = watermarkSettings.text;

  if (sliderFontSize && valFontSizeLabel) {
    const fs = Number(watermarkSettings.fontSizePercent) || 3.2;
    sliderFontSize.value = fs;
    valFontSizeLabel.textContent = `${fs.toFixed(1)}%`;
  }

  if (sliderOpacity && valOpacityLabel) {
    const pct = Math.round((Number(watermarkSettings.opacity) || 0.32) * 100);
    sliderOpacity.value = pct;
    valOpacityLabel.textContent = `${pct}%`;
  }

  if (sliderAngle) {
    sliderAngle.value = watermarkSettings.angle;
    document.getElementById('valAngle').textContent = `${watermarkSettings.angle}°`;
  }
  if (sliderSpacingX) {
    sliderSpacingX.value = watermarkSettings.spacingXPercent;
    document.getElementById('valSpacingX').textContent = `${watermarkSettings.spacingXPercent}%`;
  }
  if (sliderSpacingY) {
    sliderSpacingY.value = watermarkSettings.spacingYPercent;
    document.getElementById('valSpacingY').textContent = `${watermarkSettings.spacingYPercent}%`;
  }
  if (sliderJitter) {
    sliderJitter.value = watermarkSettings.jitterPercent;
    document.getElementById('valJitter').textContent = `${watermarkSettings.jitterPercent}%`;
  }
  if (checkStagger) checkStagger.checked = Boolean(watermarkSettings.staggerRows);
  if (checkOutline) checkOutline.checked = Boolean(watermarkSettings.strokeOutline);
  if (checkSecurityMesh) checkSecurityMesh.checked = Boolean(watermarkSettings.securityMesh);
  if (checkDynamicJitter) checkDynamicJitter.checked = Boolean(watermarkSettings.dynamicJitter);
  if (checkExtraProtection) {
    checkExtraProtection.checked = Boolean(
      watermarkSettings.securityMesh &&
      watermarkSettings.dynamicJitter &&
      watermarkSettings.strokeOutline
    );
  }

  // Pola
  const activePattern = watermarkSettings.pattern || 'tiled';
  document.querySelectorAll('.pattern-toggle-btn').forEach(b => {
    const isMatch = b.getAttribute('data-pattern') === activePattern;
    b.classList.toggle('active', isMatch);
    b.setAttribute('aria-pressed', String(isMatch));
  });
  updateTiledControlsVisibility(activePattern);

  // Warna Teks
  const currentColor = (watermarkSettings.color || '').toLowerCase();
  document.querySelectorAll('.color-dot').forEach(d => {
    const dotColor = (d.getAttribute('data-color') || '').toLowerCase();
    const isMatch = dotColor === currentColor;
    d.classList.toggle('active', isMatch);
    d.setAttribute('aria-pressed', String(isMatch));
  });
  if (customInk && watermarkSettings.color) customInk.value = watermarkSettings.color;

  preview.setWatermarkSettings(watermarkSettings);
}

function setupAdvancedSliders() {
  const sliderAngle = document.getElementById('sliderAngle');
  const sliderSpacingX = document.getElementById('sliderSpacingX');
  const sliderSpacingY = document.getElementById('sliderSpacingY');
  const sliderJitter = document.getElementById('sliderJitter');
  const checkStagger = document.getElementById('checkStagger');
  const checkOutline = document.getElementById('checkOutline');
  const checkSecurityMesh = document.getElementById('checkSecurityMesh');
  const checkDynamicJitter = document.getElementById('checkDynamicJitter');
  const checkExtraProtection = document.getElementById('checkExtraProtection');
  const customInk = document.getElementById('customColorPicker');
  const btnSavePreset = document.getElementById('btnSavePreset');
  const btnResetWatermark = document.getElementById('btnResetWatermark');

  sliderAngle?.addEventListener('input', (e) => {
    watermarkSettings.angle = parseFloat(e.target.value);
    document.getElementById('valAngle').textContent = `${watermarkSettings.angle}°`;
    clearActivePresetHighlight();
    preview.setWatermarkSettings(watermarkSettings);
  });

  sliderSpacingX?.addEventListener('input', (e) => {
    watermarkSettings.spacingXPercent = parseFloat(e.target.value);
    document.getElementById('valSpacingX').textContent = `${watermarkSettings.spacingXPercent}%`;
    clearActivePresetHighlight();
    preview.setWatermarkSettings(watermarkSettings);
  });

  sliderSpacingY?.addEventListener('input', (e) => {
    watermarkSettings.spacingYPercent = parseFloat(e.target.value);
    document.getElementById('valSpacingY').textContent = `${watermarkSettings.spacingYPercent}%`;
    clearActivePresetHighlight();
    preview.setWatermarkSettings(watermarkSettings);
  });

  sliderJitter?.addEventListener('input', (e) => {
    watermarkSettings.jitterPercent = parseFloat(e.target.value);
    document.getElementById('valJitter').textContent = `${watermarkSettings.jitterPercent}%`;
    clearActivePresetHighlight();
    preview.setWatermarkSettings(watermarkSettings);
  });

  checkStagger?.addEventListener('change', (e) => {
    watermarkSettings.staggerRows = e.target.checked;
    clearActivePresetHighlight();
    preview.setWatermarkSettings(watermarkSettings);
  });

  const syncExtraProtectionToggle = () => {
    if (checkExtraProtection) {
      checkExtraProtection.checked = Boolean(
        watermarkSettings.securityMesh &&
        watermarkSettings.dynamicJitter &&
        watermarkSettings.strokeOutline
      );
    }
  };

  checkOutline?.addEventListener('change', (e) => {
    watermarkSettings.strokeOutline = e.target.checked;
    syncExtraProtectionToggle();
    clearActivePresetHighlight();
    preview.setWatermarkSettings(watermarkSettings);
  });

  checkSecurityMesh?.addEventListener('change', (e) => {
    watermarkSettings.securityMesh = e.target.checked;
    syncExtraProtectionToggle();
    clearActivePresetHighlight();
    preview.setWatermarkSettings(watermarkSettings);
  });

  checkDynamicJitter?.addEventListener('change', (e) => {
    watermarkSettings.dynamicJitter = e.target.checked;
    syncExtraProtectionToggle();
    clearActivePresetHighlight();
    preview.setWatermarkSettings(watermarkSettings);
  });

  checkExtraProtection?.addEventListener('change', (e) => {
    const enabled = e.target.checked;
    watermarkSettings.securityMesh = enabled;
    watermarkSettings.dynamicJitter = enabled;
    if (enabled) {
      watermarkSettings.strokeOutline = true;
    }
    if (checkSecurityMesh) checkSecurityMesh.checked = watermarkSettings.securityMesh;
    if (checkDynamicJitter) checkDynamicJitter.checked = watermarkSettings.dynamicJitter;
    if (checkOutline) checkOutline.checked = watermarkSettings.strokeOutline;
    clearActivePresetHighlight();
    preview.setWatermarkSettings(watermarkSettings);
  });

  btnResetWatermark?.addEventListener('click', () => {
    const presets = getSavedPresets();
    if (presets.length > 0) {
      applyPresetSettings(presets[0].settings);
      renderPresetChips(presets[0].id);
      showToast('Pengaturan watermark dikembalikan ke setelan awal.');
    }
  });

  const colorDots = document.querySelectorAll('.color-dot');
  colorDots.forEach(dot => {
    dot.addEventListener('click', () => {
      colorDots.forEach(c => {
        c.classList.remove('active');
        c.setAttribute('aria-pressed', 'false');
      });
      dot.classList.add('active');
      dot.setAttribute('aria-pressed', 'true');
      const c = dot.getAttribute('data-color') || '#C8372D';
      watermarkSettings.color = c;
      if (customInk) customInk.value = c;
      clearActivePresetHighlight();
      preview.setWatermarkSettings(watermarkSettings);
    });
  });

  customInk?.addEventListener('input', (e) => {
    colorDots.forEach(c => {
      c.classList.remove('active');
      c.setAttribute('aria-pressed', 'false');
    });
    watermarkSettings.color = e.target.value;
    clearActivePresetHighlight();
    preview.setWatermarkSettings(watermarkSettings);
  });

  const saveModal = document.getElementById('savePresetModal');
  const inputPresetName = document.getElementById('inputPresetName');
  const btnCancelSave = document.getElementById('btnCancelSavePreset');
  const btnConfirmSave = document.getElementById('btnConfirmSavePreset');

  const closeSaveModal = () => {
    if (saveModal) saveModal.style.display = 'none';
  };

  const commitSavePreset = () => {
    const name = inputPresetName?.value || '';
    if (!name.trim()) {
      showToast('Masukkan nama preset terlebih dahulu.');
      inputPresetName?.focus();
      return;
    }
    const saved = saveCustomPreset(name.trim(), watermarkSettings);
    closeSaveModal();
    if (saved) {
      renderPresetChips(saved.id);
      showToast(`Preset "${saved.name}" tersimpan.`);
    }
  };

  btnSavePreset?.addEventListener('click', () => {
    if (saveModal) {
      if (inputPresetName) inputPresetName.value = '';
      saveModal.style.display = 'flex';
      inputPresetName?.focus();
    }
  });

  btnCancelSave?.addEventListener('click', closeSaveModal);
  btnConfirmSave?.addEventListener('click', commitSavePreset);
  saveModal?.addEventListener('click', (e) => {
    if (e.target === saveModal) closeSaveModal();
  });
  inputPresetName?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      commitSavePreset();
    }
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && saveModal && saveModal.style.display === 'flex') {
      closeSaveModal();
    }
  });
}

// ==========================================
// UNDUH & EKSPOR DOKUMEN
// ==========================================
function setupDownloadControls() {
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

  formatBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      formatBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      exportFormat = btn.getAttribute('data-format') || 'png';
      if (formatLabel) formatLabel.textContent = exportFormat.toUpperCase();
      if (jpgQualityRow) jpgQualityRow.style.display = exportFormat === 'jpg' ? 'flex' : 'none';
      if (formatHintText) formatHintText.textContent = FORMAT_HINTS[exportFormat] || FORMAT_HINTS.png;
    });
  });

  qualityBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      qualityBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      jpgQuality = parseFloat(btn.getAttribute('data-quality')) || 0.92;
    });
  });

  async function executeDownload() {
    const doc = loadedDocuments[activeDocIndex];
    if (!doc) return;

    if (btnDownload) btnDownload.disabled = true;
    if (btnDownloadTop) btnDownloadTop.disabled = true;

    const isHeavyExport = Boolean(doc.isPdf || exportFormat === 'pdf');
    let overlayTimer = null;
    if (isHeavyExport) {
      showProcessingOverlay('Menyiapkan Dokumen', `Merender ${doc.name}...`);
    } else {
      overlayTimer = setTimeout(() => {
        showProcessingOverlay('Menyiapkan Dokumen', `Merender ${doc.name}...`);
      }, 180);
    }

    try {
      const { blob, filename } = await exportDocument(doc, redactionManager, watermarkSettings, exportFormat, undefined, { jpgQuality });
      triggerDownload(blob, filename);
      showToast(`Tersimpan: ${filename}`);
    } catch (err) {
      console.error(err);
      showToast('Gagal memproses dokumen.');
    } finally {
      if (overlayTimer) clearTimeout(overlayTimer);
      hideProcessingOverlay();
      if (btnDownload) btnDownload.disabled = false;
      if (btnDownloadTop) btnDownloadTop.disabled = false;
    }
  }

  async function executeShare() {
    const doc = loadedDocuments[activeDocIndex];
    if (!doc) return;
    if (btnShare) btnShare.disabled = true;

    const isHeavyExport = Boolean(doc.isPdf || exportFormat === 'pdf');
    let overlayTimer = null;
    if (isHeavyExport) {
      showProcessingOverlay('Menyiapkan Dokumen', `Memproses ${doc.name}...`);
    } else {
      overlayTimer = setTimeout(() => {
        showProcessingOverlay('Menyiapkan Dokumen', `Memproses ${doc.name}...`);
      }, 180);
    }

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
    } finally {
      if (overlayTimer) clearTimeout(overlayTimer);
      hideProcessingOverlay();
      if (btnShare) btnShare.disabled = false;
    }
  }

  btnDownload?.addEventListener('click', executeDownload);
  btnDownloadTop?.addEventListener('click', executeDownload);
  btnShare?.addEventListener('click', executeShare);

  async function executeBatchZip() {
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

// ==========================================
// RESET MEMORI LENGKAP
// ==========================================
function resetAll() {
  const previewCanvas = document.getElementById('previewCanvas');
  fullMemoryCleanup(loadedDocuments, [previewCanvas]);

  loadedDocuments = [];
  activeDocIndex = 0;
  redactionManager = new RedactionManager();
  currentZoom = 1.0;
  preview?.clear();
  preview?.setViewMode('after');

  const btnZoomReset = document.getElementById('btnZoomReset');
  if (btnZoomReset) btnZoomReset.textContent = '100%';

  const inputPurpose = document.getElementById('inputPurpose');
  if (inputPurpose) inputPurpose.value = '';

  // Bersihkan input berkas agar berkas yang sama bisa dipilih kembali
  const fileInput = document.getElementById('fileInput');
  if (fileInput) fileInput.value = '';

  const workspace = document.getElementById('appWorkspace');
  const dropzoneCard = document.getElementById('dropzoneCard');
  const previewArea = document.getElementById('previewArea');
  const btnDownload = document.getElementById('btnDownloadActive');
  const btnDownloadTop = document.getElementById('btnDownloadActiveTop');
  const btnShare = document.getElementById('btnShareActive');
  const docNameLabel = document.getElementById('activeDocName');

  workspace?.classList.add('is-empty');
  if (dropzoneCard) dropzoneCard.style.display = 'flex';
  if (previewArea) previewArea.style.display = 'none';
  if (btnDownload) btnDownload.disabled = true;
  if (btnDownloadTop) btnDownloadTop.disabled = true;
  if (btnShare) btnShare.disabled = true;
  if (docNameLabel) docNameLabel.textContent = '-';

  // Kembalikan preset dan pengaturan ke kondisi awal bawaan
  const presets = getSavedPresets();
  if (presets.length > 0) {
    applyPresetSettings(presets[0].settings);
    renderPresetChips(presets[0].id);
  }

  // Kembalikan mode ke Watermark (jika sebelumnya sedang di mode Sensor)
  const tabWatermark = document.getElementById('tabModeWatermark');
  tabWatermark?.click();

  updateSidebarList();
  updateSensorList();
  updateUndoRedoButtons();

  // Toast wajib:
  showToast('Semua data dihapus dari memori.');
}
