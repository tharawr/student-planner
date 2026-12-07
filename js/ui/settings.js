// ui/settings.js — Settings view
// Implements: Requirements 8.4, 11.5

import auth  from '../auth.js';
import store from '../store.js';

/** Render the settings view into #view-settings. */
export async function render() {
  const container = document.getElementById('view-settings');
  if (!container) return;

  const user = auth.currentUser();
  if (!user) return;

  _injectStyles();

  const { uid } = user;
  const settings = store.getForUser(uid, 'settings') ?? {};
  const notifPerm = typeof Notification !== 'undefined' ? Notification.permission : 'unsupported';

  container.innerHTML = `
    <h1>Settings</h1>

    <!-- Notification settings (Req 8.4) -->
    <section class="set-section" aria-labelledby="set-notif-title">
      <h2 id="set-notif-title" class="set-section__title">🔔 Notifications</h2>

      <div class="set-row">
        <div class="set-row__info">
          <span class="set-row__label">Browser notification permission</span>
          <span class="set-row__desc">Required to receive reminders when the tab is not active.</span>
        </div>
        <div class="set-row__control">
          ${notifPerm === 'granted'  ? '<span class="set-badge set-badge--success">✓ Granted</span>' : ''}
          ${notifPerm === 'denied'   ? '<span class="set-badge set-badge--danger">✗ Denied (allow in browser settings)</span>' : ''}
          ${notifPerm === 'default'  ? '<button class="btn btn-primary" id="btn-request-notif" type="button">Enable Notifications</button>' : ''}
          ${notifPerm === 'unsupported' ? '<span class="set-badge set-badge--muted">Not supported in this browser</span>' : ''}
        </div>
      </div>

      <form id="form-reminders" class="set-form" novalidate>
        <div class="set-row">
          <div class="set-row__info">
            <label class="set-row__label" for="lead-exam">Exam reminder lead time</label>
            <span class="set-row__desc">How many days before an exam to show a reminder.</span>
          </div>
          <div class="set-row__control">
            <select id="lead-exam">
              ${[1,2,3,5,7].map(d => `<option value="${d}" ${(settings.examLeadDays ?? 3) == d ? 'selected' : ''}>${d} day${d > 1 ? 's' : ''}</option>`).join('')}
            </select>
          </div>
        </div>

        <div class="set-row">
          <div class="set-row__info">
            <label class="set-row__label" for="lead-deadline">Deadline reminder lead time</label>
            <span class="set-row__desc">How many days before a deadline to show a reminder.</span>
          </div>
          <div class="set-row__control">
            <select id="lead-deadline">
              ${[1,2,3,5,7].map(d => `<option value="${d}" ${(settings.deadlineLeadDays ?? 3) == d ? 'selected' : ''}>${d} day${d > 1 ? 's' : ''}</option>`).join('')}
            </select>
          </div>
        </div>

        <div class="set-row">
          <div class="set-row__info">
            <label class="set-row__label" for="session-lead">Session reminder lead time</label>
            <span class="set-row__desc">Minutes before a study session to show a toast.</span>
          </div>
          <div class="set-row__control">
            <select id="session-lead">
              ${[5,10,15,20,30].map(m => `<option value="${m}" ${(settings.sessionLeadMins ?? 15) == m ? 'selected' : ''}>${m} min</option>`).join('')}
            </select>
          </div>
        </div>

        <button type="submit" class="btn btn-primary">Save Reminders</button>
        <span class="set-saved" id="reminders-saved" hidden>✓ Saved</span>
      </form>
    </section>

    <!-- Data management -->
    <section class="set-section" aria-labelledby="set-data-title">
      <h2 id="set-data-title" class="set-section__title">🗄️ Data Management</h2>

      <div class="set-row">
        <div class="set-row__info">
          <span class="set-row__label">Export data</span>
          <span class="set-row__desc">Download all your data as a JSON file.</span>
        </div>
        <button class="btn btn-secondary" id="btn-export" type="button">⬇ Export</button>
      </div>

      <div class="set-row set-row--danger">
        <div class="set-row__info">
          <span class="set-row__label">Delete all my data</span>
          <span class="set-row__desc">Permanently remove all subjects, schedule, and documents from this browser.</span>
        </div>
        <button class="btn btn-danger" id="btn-clear-data" type="button">Delete All Data</button>
      </div>
    </section>

    <!-- About -->
    <section class="set-section" aria-labelledby="set-about-title">
      <h2 id="set-about-title" class="set-section__title">ℹ️ About</h2>
      <p class="set-about">
        <strong>Student Record Management</strong> — a client-side, single-page application
        built with vanilla HTML, CSS, and JavaScript. All data is stored locally in your browser.
        No data is sent to any server.
      </p>
      <p class="set-about">Version 1.0.0</p>
    </section>
  `;

  // Request notification permission
  document.getElementById('btn-request-notif')?.addEventListener('click', async () => {
    if (typeof Notification !== 'undefined') {
      await Notification.requestPermission();
      render();
    }
  });

  // Save reminder settings
  document.getElementById('form-reminders').addEventListener('submit', (e) => {
    e.preventDefault();
    const updated = {
      ...settings,
      examLeadDays:    parseInt(document.getElementById('lead-exam').value, 10),
      deadlineLeadDays: parseInt(document.getElementById('lead-deadline').value, 10),
      sessionLeadMins: parseInt(document.getElementById('session-lead').value, 10),
    };
    store.setForUser(uid, 'settings', updated);
    _flashSaved('reminders-saved');
  });

  // Export
  document.getElementById('btn-export').addEventListener('click', () => {
    const data = {};
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.endsWith(`:${uid}`)) {
        try { data[key] = JSON.parse(localStorage.getItem(key)); } catch { data[key] = localStorage.getItem(key); }
      }
    }
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href     = url;
    a.download = `srm-export-${new Date().toISOString().slice(0,10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  });

  // Clear all data
  document.getElementById('btn-clear-data').addEventListener('click', () => {
    if (!confirm('This will permanently delete all your data in this browser. Are you sure?')) return;
    if (!confirm('Last chance — this cannot be undone. Continue?')) return;
    store.clearUser(uid);
    render();
  });
}

function _flashSaved(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.removeAttribute('hidden');
  setTimeout(() => el.setAttribute('hidden', ''), 2500);
}

function _injectStyles() {
  if (document.getElementById('style-settings')) return;
  const s = document.createElement('style');
  s.id = 'style-settings';
  s.textContent = `
    #view-settings { max-width: 700px; }
    #view-settings > h1 { font-family:var(--font-display); font-style:italic; margin-bottom:var(--space-6); }
    .set-section { margin-bottom:var(--space-10); }
    .set-section__title { font-family:var(--font-display); font-style:italic; font-size:var(--text-xl); margin-bottom:var(--space-5); padding-bottom:var(--space-2); border-bottom:1px solid var(--color-border); color:var(--color-text); }
    .set-form { display:flex; flex-direction:column; gap:0; }
    .set-row { display:flex; align-items:center; justify-content:space-between; gap:var(--space-6); padding:var(--space-4) 0; border-bottom:1px solid var(--color-border); flex-wrap:wrap; }
    .set-row:last-child { border-bottom:none; }
    .set-row--danger .set-row__label { color:var(--color-error); }
    .set-row__info { display:flex; flex-direction:column; gap:var(--space-1); flex:1; }
    .set-row__label { font-weight:600; color:var(--color-text); }
    .set-row__desc  { font-size:var(--text-xs); color:var(--color-text-muted); }
    .set-row__control { flex-shrink:0; }
    .set-badge { font-size:var(--text-sm); font-weight:600; padding:var(--space-1) var(--space-3); border-radius:999px; }
    .set-badge--success { background:var(--color-success-bg);  color:var(--color-success);  border:1px solid rgba(34,197,94,0.3); }
    .set-badge--danger  { background:var(--color-error-bg);    color:var(--color-error);    border:1px solid rgba(240,82,82,0.3); }
    .set-badge--muted   { background:var(--color-surface-raised); color:var(--color-text-faint); }
    .set-saved { font-size:var(--text-sm); color:var(--color-success); font-weight:600; margin-left:var(--space-3); }
    .set-about { font-size:var(--text-sm); color:var(--color-text-muted); margin-bottom:var(--space-2); }
  `;
  document.head.appendChild(s);
}
