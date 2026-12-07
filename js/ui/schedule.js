// ui/schedule.js — Study Schedule view
// Implements: Requirements 4.6, 5.1, 5.2, 5.3, 5.4, 11.5

import auth      from '../auth.js';
import store     from '../store.js';
import scheduler from '../scheduler.js';

/** Render the schedule view into #view-schedule. */
export async function render() {
  const container = document.getElementById('view-schedule');
  if (!container) return;

  const user = auth.currentUser();
  if (!user) return;

  _injectStyles();

  const { uid } = user;
  const subjects = store.getForUser(uid, 'subjects') ?? [];
  const schedule = store.getForUser(uid, 'schedule') ?? [];

  // Group sessions by date
  const byDate = {};
  for (const s of schedule) {
    if (!byDate[s.date]) byDate[s.date] = [];
    byDate[s.date].push(s);
  }
  const dates = Object.keys(byDate).sort();

  container.innerHTML = `
    <div class="sch-header">
      <h1>Study Schedule</h1>
      <button class="btn btn-primary" id="btn-generate" type="button">⚙️ Generate Schedule</button>
    </div>

    ${schedule.length === 0 ? `
      <div class="view-empty">
        <div class="view-empty__icon" aria-hidden="true">📅</div>
        <p class="view-empty__title">No schedule yet</p>
        <p class="view-empty__desc">Add subjects with exam dates and an academic profile, then click <strong>Generate Schedule</strong>.</p>
        <div class="view-empty__actions">
          <a href="#subjects" class="btn btn-primary">Add Subjects</a>
          <a href="#profile"  class="btn btn-secondary">Academic Profile</a>
        </div>
      </div>
    ` : `
      <div class="sch-legend">
        <span class="sch-dot sch-dot--planned"></span> Planned
        <span class="sch-dot sch-dot--done"></span> Completed
        <span class="sch-dot sch-dot--missed"></span> Missed
        <span class="sch-dot sch-dot--rescheduled"></span> Rescheduled
      </div>
      <div class="sch-days">
        ${dates.map(date => _renderDay(date, byDate[date], subjects)).join('')}
      </div>
    `}
  `;

  // Generate button
  document.getElementById('btn-generate')?.addEventListener('click', () => {
    scheduler.rerun(uid);
    render();
  });

  // Mark-complete buttons
  container.querySelectorAll('.btn-complete').forEach(btn => {
    btn.addEventListener('click', () => {
      const sessionId = btn.dataset.id;
      _markComplete(uid, sessionId);
      render();
    });
  });
}

function _renderDay(date, sessions, subjects) {
  const today = new Date().toISOString().slice(0, 10);
  const isToday = date === today;
  const isPast  = date < today;

  return `
    <div class="sch-day ${isToday ? 'sch-day--today' : ''}" id="day-${date}">
      <div class="sch-day__header">
        <span class="sch-day__date">${_fmtDate(date)}</span>
        ${isToday ? '<span class="sch-day__badge">Today</span>' : ''}
      </div>
      <ul class="sch-sessions" role="list">
        ${sessions.map(s => _renderSession(s, subjects, isPast)).join('')}
      </ul>
    </div>
  `;
}

function _renderSession(s, subjects, isPast) {
  const missed = isPast && !s.completed;
  const cls = [
    'sch-session',
    s.completed  ? 'sch-session--done'        : '',
    missed       ? 'sch-session--missed'       : '',
    s.rescheduled? 'sch-session--rescheduled'  : '',
  ].filter(Boolean).join(' ');

  const subjectName = _subjectName(subjects, s.subjectId);

  return `
    <li class="${cls}">
      <span class="sch-session__time">${s.startTime ?? '–'} – ${s.endTime ?? '–'}</span>
      <span class="sch-session__name">${_escape(subjectName)}</span>
      ${s.rescheduled ? '<span class="sch-badge sch-badge--rescheduled">Rescheduled</span>' : ''}
      ${missed        ? '<span class="sch-badge sch-badge--missed">Missed</span>'       : ''}
      ${s.completed   ? '<span class="sch-badge sch-badge--done">✓ Done</span>'         : ''}
      ${!s.completed && !missed ? `
        <button class="btn btn-secondary btn-complete" data-id="${s.id}" type="button">
          Mark done
        </button>` : ''}
    </li>
  `;
}

function _markComplete(uid, sessionId) {
  const schedule = store.getForUser(uid, 'schedule') ?? [];
  const idx = schedule.findIndex(s => s.id === sessionId);
  if (idx !== -1) {
    schedule[idx].completed = true;
    schedule[idx].completedAt = new Date().toISOString();
    store.setForUser(uid, 'schedule', schedule);
  }
}

function _subjectName(subjects, subjectId) {
  return subjects.find(s => s.id === subjectId)?.name ?? subjectId ?? 'Study';
}

function _fmtDate(isoStr) {
  const d = new Date(isoStr + 'T00:00:00');
  return d.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });
}

function _escape(str) {
  return String(str ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

function _injectStyles() {
  if (document.getElementById('style-schedule')) return;
  const s = document.createElement('style');
  s.id = 'style-schedule';
  s.textContent = `
    #view-schedule { max-width: 860px; }
    .sch-header { display:flex; align-items:center; justify-content:space-between; margin-bottom:var(--space-6); flex-wrap:wrap; gap:var(--space-3); }
    .sch-header h1 { font-family:var(--font-display); font-style:italic; }
    .sch-legend { display:flex; align-items:center; gap:var(--space-4); font-size:var(--text-xs); color:var(--color-text-muted); margin-bottom:var(--space-4); flex-wrap:wrap; }
    .sch-dot { display:inline-block; width:8px; height:8px; border-radius:50%; }
    .sch-dot--planned     { background:var(--color-primary); }
    .sch-dot--done        { background:var(--color-success); }
    .sch-dot--missed      { background:var(--color-error); }
    .sch-dot--rescheduled { background:var(--color-warning); }
    .sch-days { display:flex; flex-direction:column; gap:var(--space-4); }
    .sch-day { background:var(--color-surface); border:1px solid var(--color-border); border-radius:var(--radius-lg); overflow:hidden; }
    .sch-day--today { border-color:rgba(59,126,248,0.5); box-shadow:0 0 0 1px rgba(59,126,248,0.15); }
    .sch-day__header { display:flex; align-items:center; gap:var(--space-3); padding:var(--space-3) var(--space-4); background:var(--color-surface-raised); border-bottom:1px solid var(--color-border); }
    .sch-day__date { font-weight:600; font-size:var(--text-sm); color:var(--color-text); }
    .sch-day__badge { font-size:var(--text-xs); background:var(--color-primary); color:#fff; border-radius:999px; padding:2px 10px; font-weight:600; }
    .sch-sessions { display:flex; flex-direction:column; }
    .sch-session { display:flex; align-items:center; gap:var(--space-3); padding:var(--space-3) var(--space-4); border-bottom:1px solid var(--color-border); flex-wrap:wrap; transition:background 0.1s; }
    .sch-session:last-child { border-bottom:none; }
    .sch-session:hover { background:var(--color-surface-raised); }
    .sch-session--done        { opacity:0.45; }
    .sch-session--missed      { background:var(--color-error-bg); }
    .sch-session--rescheduled { border-left:3px solid var(--color-warning); }
    .sch-session__time { font-size:var(--text-xs); color:var(--color-text-muted); min-width:100px; font-variant-numeric:tabular-nums; }
    .sch-session__name { flex:1; font-weight:500; color:var(--color-text); }
    .sch-badge { font-size:var(--text-xs); border-radius:999px; padding:2px 10px; font-weight:600; }
    .sch-badge--done        { background:var(--color-success-bg);  color:var(--color-success);  border:1px solid rgba(34,197,94,0.3); }
    .sch-badge--missed      { background:var(--color-error-bg);    color:var(--color-error);    border:1px solid rgba(240,82,82,0.3); }
    .sch-badge--rescheduled { background:var(--color-warning-bg);  color:var(--color-warning);  border:1px solid rgba(245,158,11,0.3); }
    .btn-complete { font-size:var(--text-xs); padding:3px 12px; }
  `;
  document.head.appendChild(s);
}
