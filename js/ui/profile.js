// ui/profile.js — Academic Profile view
// Implements: Requirements 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 11.5

import auth      from '../auth.js';
import store     from '../store.js';
import scheduler from '../scheduler.js';

/** Render the profile view into #view-profile. */
export async function render() {
  const container = document.getElementById('view-profile');
  if (!container) return;

  const user = auth.currentUser();
  if (!user) return;

  _injectStyles();

  const { uid, username } = user;
  const profile   = store.getForUser(uid, 'profile')   ?? {};
  const timetable = store.getForUser(uid, 'timetable') ?? [];
  const daily     = store.getForUser(uid, 'daily')     ?? [];

  container.innerHTML = `
    <h1>Academic Profile</h1>
    <p class="prof-username">Logged in as <strong>${_escape(username)}</strong></p>

    <!-- Section 1: Academic Calendar (Req 2.1) -->
    <section class="prof-section" aria-labelledby="cal-section-title">
      <h2 id="cal-section-title" class="prof-section__title">📆 Academic Calendar</h2>
      <form id="form-calendar" class="prof-form" novalidate>
        <div class="prof-form__row">
          <div class="field">
            <label class="field__label field__label--required" for="sem-start">Semester Start</label>
            <input id="sem-start" type="date" value="${profile.semStart ?? ''}" required />
          </div>
          <div class="field">
            <label class="field__label field__label--required" for="sem-end">Semester End</label>
            <input id="sem-end" type="date" value="${profile.semEnd ?? ''}" required />
          </div>
        </div>
        <div class="field">
          <label class="field__label" for="holidays">Holidays / Breaks</label>
          <textarea id="holidays" placeholder="e.g. 2024-12-25, 2025-01-01" rows="2">${profile.holidays ?? ''}</textarea>
          <span class="field__hint">Comma-separated ISO dates (YYYY-MM-DD)</span>
        </div>
        <button type="submit" class="btn btn-primary">Save Calendar</button>
        <span class="prof-saved" id="cal-saved" hidden>✓ Saved</span>
      </form>
    </section>

    <!-- Section 2: Study Hours (Req 2.5) -->
    <section class="prof-section" aria-labelledby="hours-section-title">
      <h2 id="hours-section-title" class="prof-section__title">⏰ Preferred Study Hours</h2>
      <form id="form-hours" class="prof-form" novalidate>
        <div class="prof-form__row">
          <div class="field">
            <label class="field__label field__label--required" for="study-start">Start Time</label>
            <input id="study-start" type="time" value="${profile.studyStart ?? '08:00'}" required />
          </div>
          <div class="field">
            <label class="field__label field__label--required" for="study-end">End Time</label>
            <input id="study-end" type="time" value="${profile.studyEnd ?? '22:00'}" required />
          </div>
          <div class="field">
            <label class="field__label field__label--required" for="max-daily">Max Daily Study (hours)</label>
            <input id="max-daily" type="number" min="1" max="12" step="0.5" value="${profile.maxDailyHours ?? 4}" required />
          </div>
        </div>
        <button type="submit" class="btn btn-primary">Save Hours</button>
        <span class="prof-saved" id="hours-saved" hidden>✓ Saved</span>
      </form>
    </section>

    <!-- Section 3: Class Timetable (Req 2.2, 2.3) -->
    <section class="prof-section" aria-labelledby="tt-section-title">
      <div class="prof-section__header">
        <h2 id="tt-section-title" class="prof-section__title">📚 Class Timetable</h2>
        <button class="btn btn-primary" id="btn-add-tt" type="button">+ Add Class</button>
      </div>

      <div id="tt-form-wrap" class="prof-inline-form" hidden>
        <form id="form-tt" class="prof-form" novalidate>
          <div class="prof-form__row">
            <div class="field">
              <label class="field__label field__label--required" for="tt-subject">Subject</label>
              <input id="tt-subject" type="text" placeholder="Subject name" required />
            </div>
            <div class="field">
              <label class="field__label field__label--required" for="tt-day">Day</label>
              <select id="tt-day" required>
                ${['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday']
                  .map(d => `<option value="${d}">${d}</option>`).join('')}
              </select>
            </div>
          </div>
          <div class="prof-form__row">
            <div class="field">
              <label class="field__label field__label--required" for="tt-start">Start Time</label>
              <input id="tt-start" type="time" required />
            </div>
            <div class="field">
              <label class="field__label field__label--required" for="tt-end">End Time</label>
              <input id="tt-end" type="time" required />
            </div>
            <div class="field">
              <label class="field__label" for="tt-room">Room / Location</label>
              <input id="tt-room" type="text" placeholder="Optional" />
            </div>
          </div>
          <span class="field__error" id="tt-overlap-error"></span>
          <div class="prof-form__actions">
            <button type="submit" class="btn btn-primary">Add Class</button>
            <button type="button" class="btn btn-secondary" id="btn-cancel-tt">Cancel</button>
          </div>
        </form>
      </div>

      ${timetable.length > 0 ? `
        <ul class="prof-list" role="list">
          ${timetable.map(t => `
            <li class="prof-list__item">
              <div class="prof-list__info">
                <span class="prof-list__name">${_escape(t.subject)}</span>
                <span class="prof-list__meta">${t.day} · ${t.startTime}–${t.endTime}${t.room ? ' · ' + _escape(t.room) : ''}</span>
              </div>
              <button class="btn btn-danger btn-del-tt" data-id="${t.id}" type="button" aria-label="Delete ${_escape(t.subject)}">Delete</button>
            </li>
          `).join('')}
        </ul>
      ` : `<p class="prof-empty">No classes added yet.</p>`}
    </section>

    <!-- Section 4: Daily Schedule (Req 2.4) -->
    <section class="prof-section" aria-labelledby="daily-section-title">
      <div class="prof-section__header">
        <h2 id="daily-section-title" class="prof-section__title">🗓️ Daily Commitments</h2>
        <button class="btn btn-primary" id="btn-add-daily" type="button">+ Add Commitment</button>
      </div>

      <div id="daily-form-wrap" class="prof-inline-form" hidden>
        <form id="form-daily" class="prof-form" novalidate>
          <div class="prof-form__row">
            <div class="field">
              <label class="field__label field__label--required" for="daily-label">Label</label>
              <input id="daily-label" type="text" placeholder="e.g. Part-time job" required />
            </div>
            <div class="field">
              <label class="field__label" for="daily-day">Day / Date</label>
              <input id="daily-day" type="text" placeholder="Monday or 2024-12-20" />
            </div>
          </div>
          <div class="prof-form__row">
            <div class="field">
              <label class="field__label field__label--required" for="daily-start">Start Time</label>
              <input id="daily-start" type="time" required />
            </div>
            <div class="field">
              <label class="field__label field__label--required" for="daily-end">End Time</label>
              <input id="daily-end" type="time" required />
            </div>
          </div>
          <div class="prof-form__actions">
            <button type="submit" class="btn btn-primary">Add Commitment</button>
            <button type="button" class="btn btn-secondary" id="btn-cancel-daily">Cancel</button>
          </div>
        </form>
      </div>

      ${daily.length > 0 ? `
        <ul class="prof-list" role="list">
          ${daily.map(d => `
            <li class="prof-list__item">
              <div class="prof-list__info">
                <span class="prof-list__name">${_escape(d.label)}</span>
                <span class="prof-list__meta">${_escape(d.day ?? 'Recurring')} · ${d.startTime}–${d.endTime}</span>
              </div>
              <button class="btn btn-danger btn-del-daily" data-id="${d.id}" type="button" aria-label="Delete ${_escape(d.label)}">Delete</button>
            </li>
          `).join('')}
        </ul>
      ` : `<p class="prof-empty">No commitments added yet.</p>`}
    </section>
  `;

  _bindCalendarForm(uid, profile);
  _bindHoursForm(uid, profile);
  _bindTimetableForm(uid, timetable);
  _bindDailyForm(uid, daily);
}

function _bindCalendarForm(uid, profile) {
  document.getElementById('form-calendar').addEventListener('submit', (e) => {
    e.preventDefault();
    const semStart = document.getElementById('sem-start').value;
    const semEnd   = document.getElementById('sem-end').value;
    const holidays = document.getElementById('holidays').value.trim();
    const updated  = { ...profile, semStart, semEnd, holidays };
    store.setForUser(uid, 'profile', updated);
    scheduler.rerun(uid);
    _flashSaved('cal-saved');
  });
}

function _bindHoursForm(uid, profile) {
  document.getElementById('form-hours').addEventListener('submit', (e) => {
    e.preventDefault();
    const studyStart    = document.getElementById('study-start').value;
    const studyEnd      = document.getElementById('study-end').value;
    const maxDailyHours = parseFloat(document.getElementById('max-daily').value);
    const updated = { ...store.getForUser(uid, 'profile') ?? {}, studyStart, studyEnd, maxDailyHours };
    store.setForUser(uid, 'profile', updated);
    scheduler.rerun(uid);
    _flashSaved('hours-saved');
  });
}

function _bindTimetableForm(uid, timetable) {
  document.getElementById('btn-add-tt').addEventListener('click', () => {
    document.getElementById('tt-form-wrap').removeAttribute('hidden');
    document.getElementById('tt-subject').focus();
  });
  document.getElementById('btn-cancel-tt').addEventListener('click', () => {
    document.getElementById('tt-form-wrap').setAttribute('hidden', '');
  });
  document.getElementById('form-tt').addEventListener('submit', (e) => {
    e.preventDefault();
    const subject   = document.getElementById('tt-subject').value.trim();
    const day       = document.getElementById('tt-day').value;
    const startTime = document.getElementById('tt-start').value;
    const endTime   = document.getElementById('tt-end').value;
    const room      = document.getElementById('tt-room').value.trim();
    const errEl     = document.getElementById('tt-overlap-error');
    errEl.textContent = '';

    if (!subject || !startTime || !endTime) return;

    const current = store.getForUser(uid, 'timetable') ?? [];
    // Overlap check (Req 2.3)
    const overlap = current.find(t =>
      t.day === day &&
      !(endTime <= t.startTime || startTime >= t.endTime)
    );
    if (overlap) {
      errEl.textContent = `Overlap with "${overlap.subject}" (${overlap.startTime}–${overlap.endTime}) on ${day}.`;
      return;
    }

    current.push({ id: crypto.randomUUID(), subject, day, startTime, endTime, room });
    store.setForUser(uid, 'timetable', current);
    scheduler.rerun(uid);
    document.getElementById('tt-form-wrap').setAttribute('hidden', '');
    render();
  });

  document.querySelectorAll('.btn-del-tt').forEach(btn => {
    btn.addEventListener('click', () => {
      const id      = btn.dataset.id;
      const updated = (store.getForUser(uid, 'timetable') ?? []).filter(t => t.id !== id);
      store.setForUser(uid, 'timetable', updated);
      scheduler.rerun(uid);
      render();
    });
  });
}

function _bindDailyForm(uid, daily) {
  document.getElementById('btn-add-daily').addEventListener('click', () => {
    document.getElementById('daily-form-wrap').removeAttribute('hidden');
    document.getElementById('daily-label').focus();
  });
  document.getElementById('btn-cancel-daily').addEventListener('click', () => {
    document.getElementById('daily-form-wrap').setAttribute('hidden', '');
  });
  document.getElementById('form-daily').addEventListener('submit', (e) => {
    e.preventDefault();
    const label     = document.getElementById('daily-label').value.trim();
    const day       = document.getElementById('daily-day').value.trim();
    const startTime = document.getElementById('daily-start').value;
    const endTime   = document.getElementById('daily-end').value;
    if (!label || !startTime || !endTime) return;

    const current = store.getForUser(uid, 'daily') ?? [];
    current.push({ id: crypto.randomUUID(), label, day: day || null, startTime, endTime });
    store.setForUser(uid, 'daily', current);
    scheduler.rerun(uid);
    document.getElementById('daily-form-wrap').setAttribute('hidden', '');
    render();
  });

  document.querySelectorAll('.btn-del-daily').forEach(btn => {
    btn.addEventListener('click', () => {
      const id      = btn.dataset.id;
      const updated = (store.getForUser(uid, 'daily') ?? []).filter(d => d.id !== id);
      store.setForUser(uid, 'daily', updated);
      scheduler.rerun(uid);
      render();
    });
  });
}

function _flashSaved(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.removeAttribute('hidden');
  setTimeout(() => el.setAttribute('hidden', ''), 2500);
}

function _escape(str) {
  return String(str ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

function _injectStyles() {
  if (document.getElementById('style-profile')) return;
  const s = document.createElement('style');
  s.id = 'style-profile';
  s.textContent = `
    #view-profile { max-width: 760px; }
    #view-profile > h1 { font-family:var(--font-display); font-style:italic; margin-bottom:var(--space-1); }
    .prof-username { color:var(--color-text-muted); font-size:var(--text-sm); margin-bottom:var(--space-6); }
    .prof-section { margin-bottom:var(--space-8); }
    .prof-section__header { display:flex; align-items:center; justify-content:space-between; margin-bottom:var(--space-4); flex-wrap:wrap; gap:var(--space-3); }
    .prof-section__title { font-family:var(--font-display); font-style:italic; font-size:var(--text-xl); margin-bottom:var(--space-4); color:var(--color-text); }
    .prof-form { max-width:600px; }
    .prof-form__row { display:grid; grid-template-columns:repeat(auto-fill,minmax(180px,1fr)); gap:var(--space-4); }
    .prof-form__actions { display:flex; gap:var(--space-3); margin-top:var(--space-2); }
    .prof-inline-form { background:var(--color-surface-raised); border:1px solid var(--color-border-subtle); border-radius:var(--radius-lg); padding:var(--space-5); margin-bottom:var(--space-4); }
    .prof-saved { font-size:var(--text-sm); color:var(--color-success); margin-left:var(--space-3); font-weight:600; }
    .prof-list { display:flex; flex-direction:column; gap:var(--space-2); }
    .prof-list__item { display:flex; align-items:center; justify-content:space-between; gap:var(--space-3); background:var(--color-surface); border:1px solid var(--color-border); border-radius:var(--radius-md); padding:var(--space-3) var(--space-4); flex-wrap:wrap; transition:border-color 0.15s; }
    .prof-list__item:hover { border-color:var(--color-border-subtle); }
    .prof-list__info { display:flex; flex-direction:column; flex:1; gap:2px; }
    .prof-list__name { font-weight:600; color:var(--color-text); }
    .prof-list__meta { font-size:var(--text-xs); color:var(--color-text-muted); }
    .prof-empty { font-size:var(--text-sm); color:var(--color-text-faint); font-style:italic; }
    .field__hint { font-size:var(--text-xs); color:var(--color-text-faint); margin-top:2px; }
  `;
  document.head.appendChild(s);
}
