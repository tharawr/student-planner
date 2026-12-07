// ui/progress.js — Weekly Progress view
// Implements: Requirements 6.1, 6.2, 6.3, 6.4, 11.5

import auth  from '../auth.js';
import store from '../store.js';

/** Render the progress view into #view-progress. */
export async function render() {
  const container = document.getElementById('view-progress');
  if (!container) return;

  const user = auth.currentUser();
  if (!user) return;

  _injectStyles();

  const { uid } = user;

  // Determine week offset from session state
  let offset = parseInt(sessionStorage.getItem('progress-week-offset') ?? '0', 10);

  _renderProgress(container, uid, offset);
}

function _renderProgress(container, uid, offset) {
  sessionStorage.setItem('progress-week-offset', String(offset));

  const { start, end } = _weekBounds(offset);
  const subjects = store.getForUser(uid, 'subjects') ?? [];
  const schedule = store.getForUser(uid, 'schedule') ?? [];

  const startStr = start.toISOString().slice(0, 10);
  const endStr   = end.toISOString().slice(0, 10);

  // Filter sessions in this week
  const weekSessions = schedule.filter(s => s.date >= startStr && s.date <= endStr);

  // Per-day stats (Req 6.1)
  const days = [];
  for (let i = 0; i < 7; i++) {
    const d    = new Date(start);
    d.setDate(d.getDate() + i);
    const dStr = d.toISOString().slice(0, 10);
    const all  = weekSessions.filter(s => s.date === dStr);
    days.push({
      date:      dStr,
      label:     d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }),
      planned:   all.length,
      completed: all.filter(s => s.completed).length,
      missed:    all.filter(s => !s.completed && s.date < new Date().toISOString().slice(0, 10)).length,
    });
  }

  // Per-subject stats (Req 6.2)
  const subjStats = subjects.map(subj => {
    const all   = weekSessions.filter(s => s.subjectId === subj.id);
    const done  = all.filter(s => s.completed).length;
    const pct   = all.length > 0 ? Math.round(done / all.length * 100) : 0;
    return { ...subj, planned: all.length, completed: done, pct };
  }).filter(s => s.planned > 0);

  const weekLabel = `${_fmtDateShort(start)} – ${_fmtDateShort(end)}`;

  container.innerHTML = `
    <div class="prog-header">
      <h1>Progress</h1>
      <div class="prog-nav">
        <button class="btn btn-secondary" id="btn-prev-week" type="button" aria-label="Previous week">‹ Prev</button>
        <span class="prog-nav__label">${weekLabel}</span>
        <button class="btn btn-secondary" id="btn-next-week" type="button" aria-label="Next week" ${offset >= 0 ? 'disabled' : ''}>Next ›</button>
      </div>
    </div>

    <!-- Day-by-day summary (Req 6.1) -->
    <div class="prog-section">
      <h2 class="prog-section__title">📆 Daily Overview</h2>
      <div class="prog-days">
        ${days.map(d => {
          const pct = d.planned > 0 ? Math.round(d.completed / d.planned * 100) : 0;
          const isToday = d.date === new Date().toISOString().slice(0, 10);
          return `
            <div class="prog-day ${isToday ? 'prog-day--today' : ''}" aria-label="${d.label}: ${d.completed} of ${d.planned} sessions">
              <div class="prog-day__label">${d.label}</div>
              <div class="prog-day__bar-wrap">
                <div class="prog-day__bar">
                  <div
                    class="prog-day__fill prog-day__fill--complete"
                    style="height:${pct}%"
                    role="presentation"
                    aria-hidden="true"
                  ></div>
                </div>
                <div class="prog-day__pct">${d.planned > 0 ? pct + '%' : '—'}</div>
              </div>
              <div class="prog-day__counts">
                <span class="prog-pill prog-pill--done">${d.completed} done</span>
                ${d.missed > 0 ? `<span class="prog-pill prog-pill--missed">${d.missed} missed</span>` : ''}
                ${d.planned === 0 ? '<span class="prog-pill">No sessions</span>' : ''}
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </div>

    <!-- Per-subject completion (Req 6.2 & 6.3) -->
    <div class="prog-section">
      <h2 class="prog-section__title">📚 Subject Completion</h2>
      ${subjStats.length > 0 ? `
        <ul class="prog-subjects" role="list">
          ${subjStats.map(s => `
            <li class="prog-subject">
              <div class="prog-subject__info">
                <span class="prog-subject__name">${_escape(s.name)}</span>
                <span class="prog-subject__pct">${s.pct}%</span>
              </div>
              <!-- Pure CSS/HTML progress bar (Req 6.3) -->
              <div
                class="prog-bar"
                role="progressbar"
                aria-valuenow="${s.pct}"
                aria-valuemin="0"
                aria-valuemax="100"
                aria-label="${_escape(s.name)}: ${s.pct}% complete"
              >
                <div class="prog-bar__fill" style="width:${s.pct}%"></div>
              </div>
              <div class="prog-subject__detail">
                <span class="prog-pill prog-pill--done">${s.completed} / ${s.planned} sessions</span>
              </div>
            </li>
          `).join('')}
        </ul>
      ` : `
        <div class="view-empty">
          <div class="view-empty__icon" aria-hidden="true">📈</div>
          <p class="view-empty__title">No data for this week</p>
          <p class="view-empty__desc">Complete some study sessions to see your progress here.</p>
        </div>
      `}
    </div>
  `;

  document.getElementById('btn-prev-week').addEventListener('click', () => {
    _renderProgress(container, uid, offset - 1);
  });
  document.getElementById('btn-next-week').addEventListener('click', () => {
    if (offset < 0) _renderProgress(container, uid, offset + 1);
  });
}

/** Get the Monday–Sunday bounds for a week at `offset` weeks from today. */
function _weekBounds(offset) {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const day = now.getDay(); // 0=Sun
  // Start from Monday
  const monday = new Date(now);
  monday.setDate(now.getDate() - ((day + 6) % 7) + offset * 7);
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  return { start: monday, end: sunday };
}

function _fmtDateShort(d) {
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function _escape(str) {
  return String(str ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

function _injectStyles() {
  if (document.getElementById('style-progress')) return;
  const s = document.createElement('style');
  s.id = 'style-progress';
  s.textContent = `
    #view-progress { max-width: 860px; }
    .prog-header { display:flex; align-items:center; justify-content:space-between; margin-bottom:var(--space-6); flex-wrap:wrap; gap:var(--space-3); }
    .prog-header h1 { font-family:var(--font-display); font-style:italic; }
    .prog-nav { display:flex; align-items:center; gap:var(--space-3); flex-wrap:wrap; }
    .prog-nav__label { font-weight:600; font-size:var(--text-sm); color:var(--color-text-muted); min-width:180px; text-align:center; }
    .prog-section { margin-bottom:var(--space-8); }
    .prog-section__title { font-family:var(--font-display); font-style:italic; font-size:var(--text-xl); margin-bottom:var(--space-4); border-bottom:1px solid var(--color-border); padding-bottom:var(--space-2); color:var(--color-text); }
    .prog-days { display:grid; grid-template-columns:repeat(7,1fr); gap:var(--space-3); }
    @media (max-width:767px) { .prog-days { grid-template-columns:repeat(2,1fr); } }
    .prog-day { background:var(--color-surface); border:1px solid var(--color-border); border-radius:var(--radius-lg); padding:var(--space-3); display:flex; flex-direction:column; align-items:center; gap:var(--space-2); transition:border-color 0.15s; }
    .prog-day:hover { border-color:var(--color-border-subtle); }
    .prog-day--today { border-color:rgba(59,126,248,0.4); background:linear-gradient(135deg,var(--color-surface),rgba(59,126,248,0.04)); }
    .prog-day__label { font-size:var(--text-xs); font-weight:600; color:var(--color-text-muted); text-align:center; text-transform:uppercase; letter-spacing:.04em; }
    .prog-day__bar-wrap { display:flex; flex-direction:column; align-items:center; gap:var(--space-1); }
    .prog-day__bar { width:24px; height:80px; background:var(--color-surface-raised); border-radius:var(--radius-sm); overflow:hidden; display:flex; flex-direction:column; justify-content:flex-end; border:1px solid var(--color-border); }
    .prog-day__fill { width:100%; border-radius:var(--radius-sm); transition:height 0.5s ease; }
    .prog-day__fill--complete { background:var(--color-primary); }
    .prog-day__pct { font-size:var(--text-xs); font-weight:700; color:var(--color-text-muted); }
    .prog-day__counts { display:flex; flex-direction:column; align-items:center; gap:2px; width:100%; }
    .prog-pill { display:inline-block; font-size:10px; border-radius:999px; padding:1px 8px; }
    .prog-pill         { background:var(--color-surface-raised); color:var(--color-text-faint); }
    .prog-pill--done   { background:var(--color-success-bg);  color:var(--color-success); }
    .prog-pill--missed { background:var(--color-error-bg);    color:var(--color-error); }
    .prog-subjects { display:flex; flex-direction:column; gap:var(--space-4); max-width:600px; }
    .prog-subject { background:var(--color-surface); border:1px solid var(--color-border); border-radius:var(--radius-lg); padding:var(--space-4); }
    .prog-subject__info { display:flex; justify-content:space-between; align-items:center; margin-bottom:var(--space-2); }
    .prog-subject__name { font-weight:600; color:var(--color-text); }
    .prog-subject__pct  { font-weight:700; color:var(--color-primary); }
    .prog-bar { width:100%; height:10px; background:var(--color-surface-raised); border-radius:5px; overflow:hidden; margin-bottom:var(--space-2); border:1px solid var(--color-border); }
    .prog-bar__fill { height:100%; background:var(--color-primary); border-radius:5px; transition:width 0.5s ease; }
    .prog-subject__detail { display:flex; gap:var(--space-2); flex-wrap:wrap; }
  `;
  document.head.appendChild(s);
}
