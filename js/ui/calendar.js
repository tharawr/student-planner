// ui/calendar.js — Calendar view
// Implements: Requirements 7.1, 7.2, 7.3, 7.4, 7.5, 11.5

import auth      from '../auth.js';
import store     from '../store.js';
import scheduler from '../scheduler.js';

/** Render the calendar view into #view-calendar. */
export async function render() {
  const container = document.getElementById('view-calendar');
  if (!container) return;

  const user = auth.currentUser();
  if (!user) return;

  _injectStyles();

  const { uid } = user;
  const state = _getOrInitState(uid);

  _renderCalendar(container, uid, state);
}

function _getOrInitState(uid) {
  const saved = sessionStorage.getItem('cal-state');
  if (saved) {
    try { return JSON.parse(saved); } catch { /* fall through */ }
  }
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth() };
}

function _saveState(state) {
  sessionStorage.setItem('cal-state', JSON.stringify(state));
}

function _renderCalendar(container, uid, state) {
  _saveState(state);
  const { year, month } = state;
  const events = store.getForUser(uid, 'events') ?? [];
  const exams  = store.getForUser(uid, 'exams')  ?? [];
  const today  = new Date();

  const monthName = new Date(year, month, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });

  // Upcoming 30-day events (list view)
  const upcoming = _upcomingEvents(events, exams, 30);

  // Build calendar grid
  const firstDay  = new Date(year, month, 1).getDay();  // 0=Sun
  const daysCount = new Date(year, month + 1, 0).getDate();

  container.innerHTML = `
    <div class="cal-header">
      <h1>Calendar</h1>
      <button class="btn btn-primary" id="btn-add-event" type="button">+ Add Event</button>
    </div>

    <!-- Add/Edit Event Form -->
    <div id="event-form-wrap" class="cal-form-wrap" hidden>
      <form id="event-form" class="cal-form" novalidate>
        <h2 id="event-form-title" class="cal-form__title">Add Event</h2>
        <input type="hidden" id="event-id" />
        <div class="field">
          <label class="field__label field__label--required" for="event-title">Title</label>
          <input id="event-title" type="text" placeholder="Event title" required />
          <span class="field__error" id="event-title-error"></span>
        </div>
        <div class="field">
          <label class="field__label field__label--required" for="event-date">Date</label>
          <input id="event-date" type="date" required />
          <span class="field__error" id="event-date-error"></span>
        </div>
        <div class="field">
          <label class="field__label" for="event-time">Time (optional)</label>
          <input id="event-time" type="time" />
        </div>
        <div class="field">
          <label class="field__label field__label--required" for="event-type">Type</label>
          <select id="event-type">
            <option value="exam">Exam</option>
            <option value="deadline">Deadline</option>
            <option value="custom" selected>Custom</option>
          </select>
        </div>
        <div class="field">
          <label class="field__label" for="event-notes">Notes (optional)</label>
          <textarea id="event-notes" rows="2"></textarea>
        </div>
        <div class="cal-form__actions">
          <button type="submit" class="btn btn-primary" id="btn-event-save">Save</button>
          <button type="button" class="btn btn-secondary" id="btn-event-cancel">Cancel</button>
        </div>
      </form>
    </div>

    <!-- Month navigation + grid -->
    <div class="cal-nav">
      <button class="btn btn-secondary" id="btn-prev-month" type="button" aria-label="Previous month">‹</button>
      <span class="cal-nav__title">${monthName}</span>
      <button class="btn btn-secondary" id="btn-next-month" type="button" aria-label="Next month">›</button>
    </div>

    <div class="cal-grid" role="grid" aria-label="Calendar for ${monthName}">
      ${['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(d =>
        `<div class="cal-cell cal-cell--header" role="columnheader">${d}</div>`
      ).join('')}
      ${Array(firstDay).fill('<div class="cal-cell cal-cell--empty"></div>').join('')}
      ${Array.from({ length: daysCount }, (_, i) => {
        const day     = i + 1;
        const dateStr = `${year}-${String(month + 1).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
        const isToday = year === today.getFullYear() && month === today.getMonth() && day === today.getDate();
        const dayEvents = _eventsOnDate(events, exams, dateStr);
        return `
          <div
            class="cal-cell cal-cell--day ${isToday ? 'cal-cell--today' : ''} ${dayEvents.length > 0 ? 'cal-cell--has-events' : ''}"
            role="gridcell"
            tabindex="0"
            data-date="${dateStr}"
            aria-label="${dateStr}${dayEvents.length > 0 ? `, ${dayEvents.length} event${dayEvents.length > 1 ? 's' : ''}` : ''}"
          >
            <span class="cal-cell__day">${day}</span>
            <div class="cal-cell__dots">
              ${dayEvents.slice(0, 3).map(e =>
                `<span class="cal-dot cal-dot--${e.type ?? 'custom'}" title="${_escape(e.title)}"></span>`
              ).join('')}
            </div>
          </div>
        `;
      }).join('')}
    </div>

    <!-- Date detail panel -->
    <div id="cal-detail" class="cal-detail" hidden aria-live="polite"></div>

    <!-- Upcoming events list (Req 7.3) -->
    <div class="cal-section">
      <h2 class="cal-section__title">📋 Upcoming Events (Next 30 Days)</h2>
      ${upcoming.length > 0 ? `
        <ul class="cal-event-list" role="list">
          ${upcoming.map(e => `
            <li class="cal-event-item cal-event-item--${e.type ?? 'custom'}">
              <span class="cal-event-item__date">${_fmtDate(e.date)}</span>
              <span class="cal-event-item__title">${_escape(e.title)}</span>
              <span class="cal-event-item__type">${e.type ?? 'custom'}</span>
              ${e.id && !e.fromExam ? `
                <div class="cal-event-item__actions">
                  <button class="btn btn-secondary btn-edit-event" data-id="${e.id}" type="button">Edit</button>
                  <button class="btn btn-danger btn-del-event" data-id="${e.id}" type="button">Delete</button>
                </div>
              ` : ''}
            </li>
          `).join('')}
        </ul>
      ` : `<p class="cal-empty">No events in the next 30 days.</p>`}
    </div>
  `;

  // Navigation
  document.getElementById('btn-prev-month').addEventListener('click', () => {
    let { year, month } = state;
    month--;
    if (month < 0) { month = 11; year--; }
    _renderCalendar(container, uid, { year, month });
  });
  document.getElementById('btn-next-month').addEventListener('click', () => {
    let { year, month } = state;
    month++;
    if (month > 11) { month = 0; year++; }
    _renderCalendar(container, uid, { year, month });
  });

  // Cell click → detail panel
  container.querySelectorAll('.cal-cell--day').forEach(cell => {
    const open = () => {
      const date = cell.dataset.date;
      _showDayDetail(container, uid, date, events, exams);
    };
    cell.addEventListener('click', open);
    cell.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
  });

  // Add event button
  document.getElementById('btn-add-event').addEventListener('click', () => {
    _openEventForm(null, null);
  });
  document.getElementById('btn-event-cancel').addEventListener('click', () => {
    document.getElementById('event-form-wrap').setAttribute('hidden', '');
  });
  document.getElementById('event-form').addEventListener('submit', (e) => {
    e.preventDefault();
    _saveEvent(uid, container, state);
  });

  // Edit/delete in list
  container.querySelectorAll('.btn-edit-event').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.id;
      const ev = (store.getForUser(uid, 'events') ?? []).find(e => e.id === id);
      if (ev) _openEventForm(ev, null);
    });
  });
  container.querySelectorAll('.btn-del-event').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.id;
      if (!confirm('Delete this event?')) return;
      const events = (store.getForUser(uid, 'events') ?? []).filter(e => e.id !== id);
      store.setForUser(uid, 'events', events);
      _renderCalendar(container, uid, state);
    });
  });
}

function _openEventForm(event, prefillDate) {
  const wrap  = document.getElementById('event-form-wrap');
  const title = document.getElementById('event-form-title');
  document.getElementById('event-id').value    = event?.id    ?? '';
  document.getElementById('event-title').value = event?.title ?? '';
  document.getElementById('event-date').value  = event?.date  ?? prefillDate ?? '';
  document.getElementById('event-time').value  = event?.time  ?? '';
  document.getElementById('event-type').value  = event?.type  ?? 'custom';
  document.getElementById('event-notes').value = event?.notes ?? '';
  title.textContent = event ? 'Edit Event' : 'Add Event';
  wrap.removeAttribute('hidden');
  document.getElementById('event-title').focus();
}

function _saveEvent(uid, container, state) {
  const id    = document.getElementById('event-id').value;
  const title = document.getElementById('event-title').value.trim();
  const date  = document.getElementById('event-date').value;
  const time  = document.getElementById('event-time').value;
  const type  = document.getElementById('event-type').value;
  const notes = document.getElementById('event-notes').value.trim();

  let valid = true;
  if (!title) {
    document.getElementById('event-title-error').textContent = 'Title is required.';
    valid = false;
  }
  if (!date) {
    document.getElementById('event-date-error').textContent = 'Date is required.';
    valid = false;
  }
  if (!valid) return;

  const events = store.getForUser(uid, 'events') ?? [];
  if (id) {
    const idx = events.findIndex(e => e.id === id);
    if (idx !== -1) {
      events[idx] = { ...events[idx], title, date, time: time || null, type, notes };
      // If linked to an exam, propagate (Req 7.5)
      if (events[idx].examId) {
        const exams = store.getForUser(uid, 'exams') ?? [];
        const ei = exams.findIndex(e => e.id === events[idx].examId);
        if (ei !== -1) { exams[ei].date = date; exams[ei].time = time || null; }
        store.setForUser(uid, 'exams', exams);
        scheduler.rerun(uid);
      }
    }
  } else {
    events.push({ id: crypto.randomUUID(), title, date, time: time || null, type, notes });
  }
  store.setForUser(uid, 'events', events);
  document.getElementById('event-form-wrap').setAttribute('hidden', '');
  _renderCalendar(container, uid, state);
}

function _showDayDetail(container, uid, date, events, exams) {
  const detail = document.getElementById('cal-detail');
  const dayEvents = _eventsOnDate(events, exams, date);

  detail.innerHTML = `
    <h3 class="cal-detail__title">📌 ${_fmtDate(date)}</h3>
    ${dayEvents.length > 0 ? `
      <ul class="cal-detail__list" role="list">
        ${dayEvents.map(e => `
          <li class="cal-event-item cal-event-item--${e.type ?? 'custom'}">
            <span class="cal-event-item__title">${_escape(e.title)}</span>
            ${e.time ? `<span class="cal-event-item__time">${e.time}</span>` : ''}
            <span class="cal-event-item__type">${e.type ?? 'custom'}</span>
            ${e.notes ? `<span class="cal-event-item__notes">${_escape(e.notes)}</span>` : ''}
          </li>
        `).join('')}
      </ul>
    ` : `<p class="cal-empty">No events on this date.</p>`}
    <button class="btn btn-primary cal-detail__add" id="btn-detail-add" type="button">+ Add event on this date</button>
  `;
  detail.removeAttribute('hidden');
  detail.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

  document.getElementById('btn-detail-add')?.addEventListener('click', () => {
    _openEventForm(null, date);
  });
}

function _eventsOnDate(events, exams, dateStr) {
  const result = [];
  for (const e of events) {
    if (e.date === dateStr) result.push(e);
  }
  for (const e of exams) {
    if (e.date === dateStr) result.push({ title: `Exam: ${e.subjectId}`, type: 'exam', date: e.date, time: e.time, fromExam: true });
  }
  return result;
}

function _upcomingEvents(events, exams, days) {
  const now   = new Date();
  const limit = new Date(now);
  limit.setDate(limit.getDate() + days);
  const all = [
    ...events,
    ...exams.map(e => ({ title: `Exam: ${e.subjectId}`, type: 'exam', date: e.date, fromExam: true })),
  ];
  return all
    .filter(e => { const d = new Date(e.date + 'T00:00:00'); return d >= now && d <= limit; })
    .sort((a, b) => a.date.localeCompare(b.date));
}

function _fmtDate(isoStr) {
  if (!isoStr) return '—';
  const d = new Date(isoStr + 'T00:00:00');
  return d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
}

function _escape(str) {
  return String(str ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

function _injectStyles() {
  if (document.getElementById('style-calendar')) return;
  const s = document.createElement('style');
  s.id = 'style-calendar';
  s.textContent = `
    #view-calendar { max-width: 900px; }
    .cal-header { display:flex; align-items:center; justify-content:space-between; margin-bottom:var(--space-6); flex-wrap:wrap; gap:var(--space-3); }
    .cal-header h1 { font-family:var(--font-display); font-style:italic; }
    .cal-form-wrap { background:var(--color-surface); border:1px solid var(--color-border-subtle); border-radius:var(--radius-lg); padding:var(--space-6); margin-bottom:var(--space-6); max-width:500px; }
    .cal-form__title { font-family:var(--font-display); font-style:italic; margin-bottom:var(--space-4); }
    .cal-form__actions { display:flex; gap:var(--space-3); margin-top:var(--space-2); }
    .cal-nav { display:flex; align-items:center; justify-content:center; gap:var(--space-4); margin-bottom:var(--space-4); }
    .cal-nav__title { font-family:var(--font-display); font-style:italic; font-size:var(--text-xl); font-weight:700; min-width:220px; text-align:center; color:var(--color-text); }
    .cal-grid { display:grid; grid-template-columns:repeat(7,1fr); gap:1px; background:var(--color-border); border:1px solid var(--color-border); border-radius:var(--radius-lg); overflow:hidden; margin-bottom:var(--space-6); }
    .cal-cell { background:var(--color-surface); padding:var(--space-2); min-height:64px; }
    .cal-cell--header { min-height:auto; padding:var(--space-2); text-align:center; font-size:var(--text-xs); font-weight:700; color:var(--color-text-faint); background:var(--color-surface-raised); text-transform:uppercase; letter-spacing:.06em; }
    .cal-cell--empty  { background:var(--color-surface-raised); opacity:0.4; }
    .cal-cell--day    { cursor:pointer; transition:background 0.1s; }
    .cal-cell--day:hover, .cal-cell--day:focus { background:var(--color-surface-raised); outline:none; }
    .cal-cell--today .cal-cell__day { background:var(--color-primary); color:#fff; border-radius:50%; width:24px; height:24px; display:flex; align-items:center; justify-content:center; }
    .cal-cell__day { font-size:var(--text-sm); font-weight:500; margin-bottom:2px; color:var(--color-text); }
    .cal-cell__dots { display:flex; gap:2px; flex-wrap:wrap; }
    .cal-dot { width:5px; height:5px; border-radius:50%; display:inline-block; }
    .cal-dot--exam     { background:var(--color-error); }
    .cal-dot--deadline { background:var(--color-warning); }
    .cal-dot--custom   { background:var(--color-primary); }
    .cal-detail { background:var(--color-surface); border:1px solid var(--color-border-subtle); border-radius:var(--radius-lg); padding:var(--space-5); margin-bottom:var(--space-6); }
    .cal-detail__title { font-family:var(--font-display); font-style:italic; margin-bottom:var(--space-3); }
    .cal-detail__list { display:flex; flex-direction:column; gap:var(--space-2); margin-bottom:var(--space-3); }
    .cal-detail__add  { margin-top:var(--space-3); }
    .cal-section { margin-bottom:var(--space-8); }
    .cal-section__title { font-family:var(--font-display); font-style:italic; font-size:var(--text-xl); margin-bottom:var(--space-3); border-bottom:1px solid var(--color-border); padding-bottom:var(--space-2); }
    .cal-event-list { display:flex; flex-direction:column; gap:var(--space-2); }
    .cal-event-item { display:flex; align-items:center; gap:var(--space-3); background:var(--color-surface); border:1px solid var(--color-border); border-radius:var(--radius-md); padding:var(--space-2) var(--space-3); flex-wrap:wrap; }
    .cal-event-item--exam     { border-left:3px solid var(--color-error); }
    .cal-event-item--deadline { border-left:3px solid var(--color-warning); }
    .cal-event-item--custom   { border-left:3px solid var(--color-primary); }
    .cal-event-item__date  { font-size:var(--text-sm); color:var(--color-text-muted); min-width:120px; }
    .cal-event-item__title { flex:1; font-weight:500; color:var(--color-text); }
    .cal-event-item__type  { font-size:var(--text-xs); color:var(--color-text-faint); text-transform:capitalize; }
    .cal-event-item__time  { font-size:var(--text-xs); color:var(--color-text-muted); }
    .cal-event-item__notes { font-size:var(--text-xs); color:var(--color-text-muted); width:100%; font-style:italic; }
    .cal-event-item__actions { display:flex; gap:var(--space-2); }
    .cal-empty { font-size:var(--text-sm); color:var(--color-text-muted); font-style:italic; }
  `;
  document.head.appendChild(s);
}
