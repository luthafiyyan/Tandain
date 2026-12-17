/**
 * sidebar.js
 * Render daftar dokumen di sidebar & bilah horizontal mobile/tablet secara aman (bebas XSS).
 */

export function renderSidebarDocuments({
  loadedDocuments,
  activeDocIndex,
  onSelectDoc,
  onRemoveDoc
}) {
  const batchStrip = document.getElementById('batchStrip');
  const batchCountBadge = document.getElementById('batchCountBadge');
  const btnBatchZip = document.getElementById('btnDownloadBatchZip');
  const btnBatchZipCompact = document.getElementById('btnDownloadBatchZipCompact');
  const sidebarDocs = document.getElementById('sidebarDocs');

  if (!batchStrip) return;

  const hasMultiple = loadedDocuments.length > 1;
  sidebarDocs?.classList.toggle('has-docs', hasMultiple);

  if (batchCountBadge) batchCountBadge.textContent = String(loadedDocuments.length);

  if (btnBatchZip) btnBatchZip.style.display = hasMultiple ? 'block' : 'none';
  if (btnBatchZipCompact) btnBatchZipCompact.style.display = hasMultiple ? 'block' : 'none';

  batchStrip.innerHTML = '';
  loadedDocuments.forEach((doc, idx) => {
    const isActive = idx === activeDocIndex;
    const item = document.createElement('div');
    item.className = `doc-list-item ${isActive ? 'active' : ''}`;
    item.setAttribute('role', 'listitem');

    const selectBtn = document.createElement('button');
    selectBtn.type = 'button';
    selectBtn.className = 'doc-select-btn';
    selectBtn.setAttribute('aria-current', isActive ? 'true' : 'false');
    selectBtn.setAttribute('aria-label', `Pilih dokumen ${doc.name}`);

    const pill = document.createElement('span');
    pill.className = 'doc-format-pill';
    pill.textContent = doc.isPdf ? 'PDF' : 'IMG';

    const title = document.createElement('span');
    title.className = 'doc-title-text';
    title.setAttribute('title', doc.name);
    title.textContent = doc.name;

    selectBtn.appendChild(pill);
    selectBtn.appendChild(title);

    const removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.className = 'btn-doc-remove';
    removeBtn.setAttribute('title', 'Hapus dokumen');
    removeBtn.setAttribute('aria-label', `Hapus dokumen ${doc.name}`);
    removeBtn.innerHTML = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12"/></svg>';

    item.appendChild(selectBtn);
    item.appendChild(removeBtn);

    selectBtn.addEventListener('click', () => {
      onSelectDoc(idx);
    });

    removeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      onRemoveDoc(idx);
    });

    batchStrip.appendChild(item);
  });
}
