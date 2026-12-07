// ui/repository.js — Certificate Repository view
// Implements: Requirements 9.1–9.7, 11.5

import auth  from '../auth.js';
import store from '../store.js';

const MAX_FILE_BYTES  = 5  * 1024 * 1024; // 5 MB
const MAX_REPO_BYTES  = 50 * 1024 * 1024; // 50 MB
const REPO_DOMAIN     = 'repository';

/** Render the repository view into #view-repository. */
export async function render() {
  const container = document.getElementById('view-repository');
  if (!container) return;

  const user = auth.currentUser();
  if (!user) return;

  _injectStyles();

  const { uid } = user;
  const state = _getState();

  _renderRepository(container, uid, state);
}

function _getState() {
  try {
    return JSON.parse(sessionStorage.getItem('repo-state') ?? 'null') ?? { query: '', sort: 'date-desc' };
  } catch {
    return { query: '', sort: 'date-desc' };
  }
}

function _saveState(s) {
  sessionStorage.setItem('repo-state', JSON.stringify(s));
}

function _renderRepository(container, uid, state) {
  _saveState(state);
  const docs = store.getForUser(uid, REPO_DOMAIN) ?? [];

  // Filter (Req 9.4)
  const q = state.query.trim().toLowerCase();
  const filtered = q
    ? docs.filter(d =>
        d.name.toLowerCase().includes(q) ||
        d.category.toLowerCase().includes(q) ||
        (d.tags ?? []).some(t => t.toLowerCase().includes(q))
      )
    : [...docs];

  // Sort (Req 9.7)
  filtered.sort((a, b) => {
    switch (state.sort) {
      case 'date-asc':  return a.uploadedAt.localeCompare(b.uploadedAt);
      case 'name-asc':  return a.name.localeCompare(b.name);
      case 'name-desc': return b.name.localeCompare(a.name);
      case 'size-asc':  return a.size - b.size;
      case 'size-desc': return b.size - a.size;
      default:          return b.uploadedAt.localeCompare(a.uploadedAt); // date-desc
    }
  });

  const totalUsed = docs.reduce((acc, d) => acc + d.size, 0);
  const usedPct   = Math.min(Math.round(totalUsed / MAX_REPO_BYTES * 100), 100);

  container.innerHTML = `
    <div class="repo-header">
      <h1>Certificate Repository</h1>
      <label class="btn btn-primary repo-upload-label" tabindex="0" role="button">
        📎 Upload File
        <input type="file" id="repo-upload-input" class="repo-file-input" accept="*/*" aria-label="Upload file" />
      </label>
    </div>

    <!-- Storage usage (Req 9.2) -->
    <div class="repo-storage" aria-label="Storage usage: ${usedPct}%">
      <span class="repo-storage__label">${_fmtSize(totalUsed)} / ${_fmtSize(MAX_REPO_BYTES)} used</span>
      <div class="repo-storage__bar" role="progressbar" aria-valuenow="${usedPct}" aria-valuemin="0" aria-valuemax="100">
        <div class="repo-storage__fill ${usedPct > 80 ? 'repo-storage__fill--warn' : ''}" style="width:${usedPct}%"></div>
      </div>
    </div>

    <!-- Search + sort controls -->
    <div class="repo-controls">
      <div class="field repo-search">
        <label class="field__label visually-hidden" for="repo-search">Search documents</label>
        <input id="repo-search" type="search" placeholder="Search by name, category, or tag…" value="${_escape(state.query)}" />
      </div>
      <div class="field repo-sort">
        <label class="field__label visually-hidden" for="repo-sort">Sort</label>
        <select id="repo-sort">
          <option value="date-desc" ${state.sort==='date-desc'?'selected':''}>Newest first</option>
          <option value="date-asc"  ${state.sort==='date-asc' ?'selected':''}>Oldest first</option>
          <option value="name-asc"  ${state.sort==='name-asc' ?'selected':''}>Name A–Z</option>
          <option value="name-desc" ${state.sort==='name-desc'?'selected':''}>Name Z–A</option>
          <option value="size-desc" ${state.sort==='size-desc'?'selected':''}>Largest first</option>
          <option value="size-asc"  ${state.sort==='size-asc' ?'selected':''}>Smallest first</option>
        </select>
      </div>
    </div>

    <!-- Upload error -->
    <div id="repo-upload-error" class="repo-error" role="alert" aria-live="polite" hidden></div>

    <!-- Document list -->
    ${filtered.length > 0 ? `
      <ul class="repo-list" role="list">
        ${filtered.map(d => _renderDoc(d)).join('')}
      </ul>
    ` : `
      <div class="view-empty">
        <div class="view-empty__icon" aria-hidden="true">🗂️</div>
        <p class="view-empty__title">${q ? 'No results' : 'No documents yet'}</p>
        <p class="view-empty__desc">${q ? 'Try a different search term.' : 'Upload certificates, transcripts, and other files to store them here.'}</p>
      </div>
    `}
  `;

  // Upload handler (Req 9.1, 9.2)
  document.getElementById('repo-upload-input').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await _handleUpload(uid, file, container, state);
    e.target.value = '';
  });

  // Search (Req 9.4)
  document.getElementById('repo-search').addEventListener('input', (e) => {
    _renderRepository(container, uid, { ...state, query: e.target.value });
  });

  // Sort (Req 9.7)
  document.getElementById('repo-sort').addEventListener('change', (e) => {
    _renderRepository(container, uid, { ...state, sort: e.target.value });
  });

  // Download (Req 9.5)
  container.querySelectorAll('.btn-repo-download').forEach(btn => {
    btn.addEventListener('click', () => _downloadDoc(uid, btn.dataset.id));
  });

  // Delete (Req 9.6)
  container.querySelectorAll('.btn-repo-delete').forEach(btn => {
    btn.addEventListener('click', () => {
      if (!confirm('Delete this document? This cannot be undone.')) return;
      const docs = (store.getForUser(uid, REPO_DOMAIN) ?? []).filter(d => d.id !== btn.dataset.id);
      store.setForUser(uid, REPO_DOMAIN, docs);
      _renderRepository(container, uid, state);
    });
  });

  // Add tag (Req 9.3)
  container.querySelectorAll('.repo-add-tag-form').forEach(form => {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const id    = form.dataset.id;
      const input = form.querySelector('.repo-tag-input');
      const tag   = input.value.trim();
      if (!tag) return;
      _addTag(uid, id, tag);
      input.value = '';
      _renderRepository(container, uid, state);
    });
  });

  // Remove tag (Req 9.3)
  container.querySelectorAll('.btn-repo-tag-remove').forEach(btn => {
    btn.addEventListener('click', () => {
      _removeTag(uid, btn.dataset.docid, btn.dataset.tag);
      _renderRepository(container, uid, state);
    });
  });
}

function _renderDoc(d) {
  return `
    <li class="repo-doc" id="doc-${d.id}">
      <div class="repo-doc__icon" aria-hidden="true">${_fileIcon(d.name)}</div>
      <div class="repo-doc__body">
        <div class="repo-doc__name">${_escape(d.name)}</div>
        <div class="repo-doc__meta">
          <span class="repo-badge repo-badge--${d.category}">${d.category}</span>
          <span class="repo-doc__size">${_fmtSize(d.size)}</span>
          <span class="repo-doc__date">${_fmtDate(d.uploadedAt)}</span>
        </div>
        <div class="repo-doc__tags">
          ${(d.tags ?? []).map(t => `
            <span class="repo-tag">
              ${_escape(t)}
              <button class="repo-tag__remove btn-repo-tag-remove" data-docid="${d.id}" data-tag="${_escape(t)}" type="button" aria-label="Remove tag ${_escape(t)}">×</button>
            </span>
          `).join('')}
          <form class="repo-add-tag-form" data-id="${d.id}">
            <input class="repo-tag-input" type="text" placeholder="+ tag" aria-label="Add tag" />
          </form>
        </div>
      </div>
      <div class="repo-doc__actions">
        <button class="btn btn-secondary btn-repo-download" data-id="${d.id}" type="button" aria-label="Download ${_escape(d.name)}">⬇ Download</button>
        <button class="btn btn-danger btn-repo-delete" data-id="${d.id}" type="button" aria-label="Delete ${_escape(d.name)}">Delete</button>
      </div>
    </li>
  `;
}

async function _handleUpload(uid, file, container, state) {
  const errEl = document.getElementById('repo-upload-error');

  if (file.size > MAX_FILE_BYTES) {
    errEl.textContent = `File too large. Maximum is 5 MB (this file is ${_fmtSize(file.size)}).`;
    errEl.removeAttribute('hidden');
    return;
  }

  const docs      = store.getForUser(uid, REPO_DOMAIN) ?? [];
  const totalUsed = docs.reduce((acc, d) => acc + d.size, 0);
  if (totalUsed + file.size > MAX_REPO_BYTES) {
    errEl.textContent = `Repository storage limit (50 MB) would be exceeded.`;
    errEl.removeAttribute('hidden');
    return;
  }

  errEl.setAttribute('hidden', '');

  const dataUrl = await _readAsDataURL(file);
  const ext = file.name.split('.').pop()?.toLowerCase();
  const category = ext === 'pdf' ? 'transcript' : ['jpg','jpeg','png','gif','webp'].includes(ext) ? 'certificate' : 'other';

  docs.push({
    id: crypto.randomUUID(),
    name: file.name,
    size: file.size,
    category,
    tags: [],
    uploadedAt: new Date().toISOString(),
    dataUrl,
  });
  store.setForUser(uid, REPO_DOMAIN, docs);
  _renderRepository(container, uid, state);
}

function _readAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function _downloadDoc(uid, id) {
  const docs = store.getForUser(uid, REPO_DOMAIN) ?? [];
  const doc  = docs.find(d => d.id === id);
  if (!doc) return;
  const a    = document.createElement('a');
  a.href     = doc.dataUrl;
  a.download = doc.name;
  a.click();
}

function _addTag(uid, docId, tag) {
  const docs = store.getForUser(uid, REPO_DOMAIN) ?? [];
  const doc  = docs.find(d => d.id === docId);
  if (!doc) return;
  if (!doc.tags) doc.tags = [];
  if (!doc.tags.includes(tag)) doc.tags.push(tag);
  store.setForUser(uid, REPO_DOMAIN, docs);
}

function _removeTag(uid, docId, tag) {
  const docs = store.getForUser(uid, REPO_DOMAIN) ?? [];
  const doc  = docs.find(d => d.id === docId);
  if (!doc) return;
  doc.tags = (doc.tags ?? []).filter(t => t !== tag);
  store.setForUser(uid, REPO_DOMAIN, docs);
}

function _fileIcon(name) {
  const ext = name.split('.').pop()?.toLowerCase();
  if (['jpg','jpeg','png','gif','webp','svg'].includes(ext)) return '🖼️';
  if (ext === 'pdf') return '📄';
  if (['doc','docx'].includes(ext)) return '📝';
  if (['xls','xlsx'].includes(ext)) return '📊';
  return '📎';
}

function _fmtSize(bytes) {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
}

function _fmtDate(isoStr) {
  if (!isoStr) return '—';
  return new Date(isoStr).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

function _escape(str) {
  return String(str ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function _injectStyles() {
  if (document.getElementById('style-repository')) return;
  const s = document.createElement('style');
  s.id = 'style-repository';
  s.textContent = `
    .repo-header { display:flex; align-items:center; justify-content:space-between; margin-bottom:var(--space-4); flex-wrap:wrap; gap:var(--space-3); }
    .repo-upload-label { cursor:pointer; }
    .repo-file-input { position:absolute; opacity:0; width:0; height:0; }
    .repo-storage { margin-bottom:var(--space-4); }
    #view-repository { max-width:900px; }
    .repo-header { display:flex; align-items:center; justify-content:space-between; margin-bottom:var(--space-4); flex-wrap:wrap; gap:var(--space-3); }
    .repo-header h1 { font-family:var(--font-display); font-style:italic; }
    .repo-upload-label { cursor:pointer; }
    .repo-file-input { position:absolute; opacity:0; width:0; height:0; }
    .repo-storage { margin-bottom:var(--space-4); }
    .repo-storage__label { font-size:var(--text-xs); color:var(--color-text-faint); display:block; margin-bottom:4px; letter-spacing:.03em; }
    .repo-storage__bar { height:4px; background:var(--color-surface-raised); border-radius:2px; overflow:hidden; }
    .repo-storage__fill { height:100%; background:var(--color-primary); border-radius:2px; transition:width 0.3s; }
    .repo-storage__fill--warn { background:var(--color-warning); }
    .repo-controls { display:flex; gap:var(--space-3); margin-bottom:var(--space-4); flex-wrap:wrap; }
    .repo-search { flex:1; min-width:200px; margin-bottom:0; }
    .repo-sort   { min-width:160px; margin-bottom:0; }
    .repo-error  { background:var(--color-error-bg); color:var(--color-error); border:1px solid rgba(240,82,82,0.3); border-radius:var(--radius-md); padding:var(--space-2) var(--space-3); font-size:var(--text-sm); margin-bottom:var(--space-4); }
    .repo-list   { display:flex; flex-direction:column; gap:var(--space-3); }
    .repo-doc    { display:flex; align-items:flex-start; gap:var(--space-3); background:var(--color-surface); border:1px solid var(--color-border); border-radius:var(--radius-lg); padding:var(--space-4); flex-wrap:wrap; transition:border-color 0.15s; }
    .repo-doc:hover { border-color:var(--color-border-subtle); }
    .repo-doc__icon { font-size:2rem; flex-shrink:0; }
    .repo-doc__body { flex:1; min-width:0; }
    .repo-doc__name { font-weight:600; word-break:break-all; margin-bottom:var(--space-1); color:var(--color-text); }
    .repo-doc__meta { display:flex; align-items:center; gap:var(--space-3); font-size:var(--text-xs); color:var(--color-text-muted); flex-wrap:wrap; margin-bottom:var(--space-2); }
    .repo-badge { font-size:var(--text-xs); border-radius:999px; padding:2px 10px; font-weight:600; }
    .repo-badge--certificate { background:rgba(59,126,248,0.15); color:#93c5fd; border:1px solid rgba(59,126,248,0.3); }
    .repo-badge--transcript  { background:var(--color-success-bg);  color:var(--color-success); border:1px solid rgba(34,197,94,0.3); }
    .repo-badge--assignment  { background:var(--color-warning-bg);  color:var(--color-warning); border:1px solid rgba(245,158,11,0.3); }
    .repo-badge--other       { background:var(--color-surface-raised); color:var(--color-text-faint); }
    .repo-doc__tags { display:flex; align-items:center; flex-wrap:wrap; gap:var(--space-2); }
    .repo-tag { display:inline-flex; align-items:center; gap:4px; background:var(--color-surface-raised); border:1px solid var(--color-border-subtle); border-radius:999px; padding:2px 10px; font-size:var(--text-xs); color:var(--color-text-muted); }
    .repo-tag__remove { background:none; border:none; cursor:pointer; color:var(--color-text-faint); font-size:1rem; line-height:1; padding:0 2px; }
    .repo-tag__remove:hover { color:var(--color-error); }
    .repo-add-tag-form { display:inline-flex; }
    .repo-tag-input { width:80px; padding:2px 8px; font-size:var(--text-xs); border:1px dashed var(--color-border-subtle); border-radius:999px; background:transparent; color:var(--color-text); }
    .repo-doc__actions { display:flex; flex-direction:column; gap:var(--space-2); flex-shrink:0; }
    .visually-hidden { position:absolute; width:1px; height:1px; overflow:hidden; clip:rect(0,0,0,0); white-space:nowrap; }
  `;
  document.head.appendChild(s);
}
