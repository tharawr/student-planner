// ui/dashboard.js — Dashboard view
// Implements: Requirements 3.5, 8.1, 8.5, 10.3, 10.4, 10.5, 11.5

import auth     from '../auth.js';
import store    from '../store.js';
import streak   from '../streak.js';
import notifier from '../notifier.js';

// ── Witty, Zomato-style motivational micro-copy ───────────────────────────────

// Shown when streak > 0 (cycles by day-of-month)
const STREAK_QUIPS = [
  "Consistency looks really good on you. 🔥",
  "Look at you — showing up again. Future topper behaviour.",
  "Your brain is basically a gym right now. Keep lifting.",
  "Even Newton studied every day. (Okay, we made that up. But still.)",
  "Every session is a brick. You're building a palace.",
  "You're the main character of your own study arc.",
  "Some call it discipline. We call it becoming legendary.",
  "Your streak is the longest relationship you've had this semester. Nurture it.",
  "Zero regrets, full marks — that's the energy.",
  "If studying were a sport, you'd be in the playoffs.",
];

// Empty-state nudges for the sessions block (rotates by hour)
const SESSION_NUDGES = [
  "Your syllabus misses you — even 30 minutes counts today.",
  "No sessions? Bold strategy. The exam won't be.",
  "Set up subjects and a profile and we'll plan the rest for you.",
  "Great things start with just one subject on the list.",
];

// Empty-state nudges for the exams block
const EXAM_NUDGES_EMPTY = [
  "No exams this week? Don't get too comfortable, future topper.",
  "Calm before the storm — or just a genuinely free week. Enjoy it.",
  "Zero exams in sight. This is your glow-up window.",
];

/** Render the dashboard view into #view-dashboard. */
export async function render() {
  const container = document.getElementById('view-dashboard');
  if (!container) return;

  const user = auth.currentUser();
  if (!user) return;

  _injectDashboardStyles();

  const { uid, username } = user;

  // Load persisted data
  const subjects = store.getForUser(uid, 'subjects') ?? [];
  const exams    = store.getForUser(uid, 'exams')    ?? [];
  const schedule = store.getForUser(uid, 'schedule') ?? [];

  // Evaluate streak (idempotent — safe to call on every render)
  streak.evaluate(uid);
  streak.checkBadges(uid);
  const freshState = streak.getState(uid) ?? { current: 0, longest: 0, badges: [] };

  // Stats
  const today         = _todayStr();
  const todaySessions = schedule.filter(s => s.date === today);
  const doneSessions  = todaySessions.filter(s => s.completed);
  const upcoming7     = _upcomingExams(exams, 7);
  const upcoming3     = _upcomingExams(exams, 3);
  const sessionPct    = todaySessions.length > 0
    ? Math.round(doneSessions.length / todaySessions.length * 100) : 0;

  // Notification permission prompt (Req 8.5)
  const needsPermPrompt =
    'Notification' in window &&
    Notification.permission === 'default' &&
    !store.getForUser(uid, 'notif-prompt-seen');

  container.innerHTML = `

    <!-- ── Exam alert banner (Req 8.1) ── -->
    ${upcoming3.length > 0 ? `
    <div class="dash-banner dash-banner--warning" role="alert">
      <span aria-hidden="true">⚠️</span>
      <div>
        <strong>Heads up:</strong> exam${upcoming3.length > 1 ? 's' : ''} in the next 3 days —
        ${upcoming3.map(e => `<span class="dash-banner__tag">${_subjectName(subjects, e.subjectId)} · ${_fmtDate(e.date)}</span>`).join('')}
      </div>
    </div>` : ''}

    <!-- ── Notification prompt (Req 8.5) ── -->
    ${needsPermPrompt ? `
    <div class="dash-banner dash-banner--info" id="notif-prompt" role="status">
      <span aria-hidden="true">🔔</span>
      <span>Allow notifications so we can nudge you before exams and sessions.</span>
      <button class="btn btn-primary" id="btn-allow-notif" type="button">Enable</button>
      <button class="btn btn-secondary" id="btn-dismiss-notif" type="button">Later</button>
    </div>` : ''}

    <!-- ── Page header ── -->
    <div class="dash-header">
      <div class="dash-header__text">
        <h1 class="dash-title">Welcome back, ${_escape(username)}.</h1>
        <p class="dash-subtitle">${_friendlyDate()}</p>
      </div>
    </div>

    <!-- ── Streak motivational quip (Req 10.5) ── -->
    ${freshState.current > 0 ? `
    <div class="dash-quip" role="status">
      <span class="dash-quip__flame" aria-hidden="true">✨</span>
      <span class="dash-quip__text">${_escape(_pick(STREAK_QUIPS))}</span>
    </div>` : `
    <div class="dash-quip dash-quip--gentle" role="status">
      <span class="dash-quip__flame" aria-hidden="true">📖</span>
      <span class="dash-quip__text">${_escape(_pick(SESSION_NUDGES))}</span>
    </div>`}

    <!-- ── Stat cards ── -->
    <div class="dash-cards">

      <!-- Sessions today -->
      <div class="dash-card" aria-label="Today's study sessions">
        <div class="dash-card__icon" aria-hidden="true">📖</div>
        <div class="dash-card__body">
          <div class="dash-card__value">${doneSessions.length}<span class="dash-card__denom"> / ${todaySessions.length}</span></div>
          <div class="dash-card__label">Sessions today</div>
        </div>
        ${todaySessions.length > 0 ? `
        <div class="dash-card__bar">
          <div
            class="dash-card__bar-fill"
            style="width:${sessionPct}%"
            role="progressbar"
            aria-valuenow="${doneSessions.length}"
            aria-valuemin="0"
            aria-valuemax="${todaySessions.length}"
            aria-label="Sessions completed today"
          ></div>
        </div>` : ''}
      </div>

      <!-- Streak (Req 10.3) -->
      <div class="dash-card dash-card--streak" aria-label="Study streak">
        <div class="dash-card__icon dash-card__icon--flame" aria-hidden="true">🔥</div>
        <div class="dash-card__body">
          <div class="dash-card__value">${freshState.current}<span class="dash-card__unit"> day${freshState.current !== 1 ? 's' : ''}</span></div>
          <div class="dash-card__label">Current streak</div>
          <div class="dash-card__sub">Best ever: <strong>${freshState.longest}</strong></div>
        </div>
      </div>

      <!-- Subjects -->
      <div class="dash-card" aria-label="Subjects enrolled">
        <div class="dash-card__icon" aria-hidden="true">📚</div>
        <div class="dash-card__body">
          <div class="dash-card__value">${subjects.length}</div>
          <div class="dash-card__label">Subject${subjects.length !== 1 ? 's' : ''} enrolled</div>
          ${subjects.length === 0 ? `<div class="dash-card__cta"><a href="#subjects" class="dash-link">Add one →</a></div>` : ''}
        </div>
      </div>

      <!-- Upcoming exams (Req 3.5) -->
      <div class="dash-card ${upcoming7.length > 0 ? 'dash-card--warning' : ''}" aria-label="Upcoming exams in 7 days">
        <div class="dash-card__icon" aria-hidden="true">📝</div>
        <div class="dash-card__body">
          <div class="dash-card__value">${upcoming7.length}</div>
          <div class="dash-card__label">Exam${upcoming7.length !== 1 ? 's' : ''} in 7 days</div>
          ${upcoming7.length > 0 ? `
          <div class="dash-card__tags">
            ${upcoming7.map(e => `<span class="dash-tag dash-tag--warning">${_escape(_subjectName(subjects, e.subjectId))}</span>`).join('')}
          </div>` : ''}
        </div>
      </div>

    </div>

    <!-- ── Streak badges (Req 10.4) ── -->
    ${freshState.badges && freshState.badges.length > 0 ? `
    <div class="dash-section">
      <h2 class="dash-section__title">🏆 Achievements</h2>
      <div class="dash-badges">
        ${freshState.badges.map(days => `
          <div class="dash-badge" title="${days}-day streak">
            <span class="dash-badge__icon" aria-hidden="true">${_badgeIcon(days)}</span>
            <span class="dash-badge__days">${days} days</span>
            <span class="dash-badge__quip">${_badgeQuip(days)}</span>
          </div>
        `).join('')}
      </div>
    </div>` : ''}

    <!-- ── Today's sessions ── -->
    <div class="dash-section">
      <h2 class="dash-section__title">📅 Today's Study Sessions</h2>
      ${todaySessions.length > 0 ? `
      <ul class="dash-session-list" role="list">
        ${todaySessions.map(s => `
          <li class="dash-session ${s.completed ? 'dash-session--done' : ''} ${s.rescheduled ? 'dash-session--rescheduled' : ''}">
            <span class="dash-session__time">${s.startTime ?? '—'}</span>
            <span class="dash-session__subject">${_escape(s.subjectName ?? s.subjectId ?? 'Study')}</span>
            ${s.rescheduled ? `<span class="dash-session__pill dash-session__pill--rescue">Rescheduled</span>` : ''}
            ${s.completed   ? `<span class="dash-session__pill dash-session__pill--done">✓ Done</span>` : ''}
          </li>
        `).join('')}
      </ul>` : `
      <div class="dash-empty-state">
        <p class="dash-empty-state__quip">${_escape(_pick(SESSION_NUDGES))}</p>
        ${schedule.length === 0 ? `
        <div class="dash-empty-state__actions">
          <a href="#subjects" class="btn btn-primary">Add Subjects</a>
          <a href="#profile"  class="btn btn-secondary">Academic Profile</a>
        </div>` : ''}
      </div>`}
    </div>

    <!-- ── Upcoming exams (Req 3.5) ── -->
    <div class="dash-section">
      <h2 class="dash-section__title">📋 Upcoming Exams</h2>
      ${upcoming7.length > 0 ? `
      <ul class="dash-exam-list" role="list">
        ${upcoming7.map(e => `
          <li class="dash-exam ${_upcomingExams([e], 3).length > 0 ? 'dash-exam--urgent' : ''}">
            <span class="dash-exam__date">${_fmtDate(e.date)}</span>
            <span class="dash-exam__name">${_escape(_subjectName(subjects, e.subjectId))}</span>
            <span class="dash-exam__type">${_escape(e.type ?? 'Exam')}</span>
            ${_upcomingExams([e], 3).length > 0 ? `<span class="dash-tag dash-tag--urgent">In 3 days!</span>` : ''}
          </li>
        `).join('')}
      </ul>` : `
      <div class="dash-empty-state">
        <p class="dash-empty-state__quip">${_escape(_pick(EXAM_NUDGES_EMPTY))}</p>
      </div>`}
    </div>

    <!-- ── Quick links ── -->
    <div class="dash-section">
      <h2 class="dash-section__title">Quick Actions</h2>
      <div class="dash-quick-links">
        <a href="#schedule"   class="dash-quick-link"><span aria-hidden="true">📅</span> Schedule</a>
        <a href="#subjects"   class="dash-quick-link"><span aria-hidden="true">📚</span> Subjects</a>
        <a href="#calendar"   class="dash-quick-link"><span aria-hidden="true">🗓️</span> Calendar</a>
        <a href="#progress"   class="dash-quick-link"><span aria-hidden="true">📈</span> Progress</a>
        <a href="#repository" class="dash-quick-link"><span aria-hidden="true">🗂️</span> Repository</a>
        <a href="#settings"   class="dash-quick-link"><span aria-hidden="true">⚙️</span> Settings</a>
      </div>
    </div>

  `;

  // Notification prompt handlers
  if (needsPermPrompt) {
    document.getElementById('btn-allow-notif')?.addEventListener('click', async () => {
      await notifier.requestPermission();
      store.setForUser(uid, 'notif-prompt-seen', true);
      document.getElementById('notif-prompt')?.remove();
    });
    document.getElementById('btn-dismiss-notif')?.addEventListener('click', () => {
      store.setForUser(uid, 'notif-prompt-seen', true);
      document.getElementById('notif-prompt')?.remove();
    });
  }
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function _todayStr() {
  return new Date().toISOString().slice(0, 10);
}

function _upcomingExams(exams, days) {
  const now = new Date();
  const limit = new Date(now);
  limit.setDate(limit.getDate() + days);
  return exams.filter(e => { const d = new Date(e.date); return d >= now && d <= limit; });
}

function _subjectName(subjects, subjectId) {
  return subjects.find(s => s.id === subjectId)?.name ?? subjectId ?? 'Unknown';
}

function _fmtDate(isoStr) {
  if (!isoStr) return '—';
  const d = new Date(isoStr + 'T00:00:00');
  return d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
}

function _friendlyDate() {
  return new Date().toLocaleDateString(undefined, {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
  });
}

/** Pick from an array — rotates by hour so it feels fresh each visit */
function _pick(arr) {
  const idx = Math.floor(Date.now() / (1000 * 60 * 60)) % arr.length;
  return arr[idx];
}

function _badgeIcon(days) {
  if (days >= 60) return '🏆';
  if (days >= 30) return '🥇';
  if (days >= 14) return '🥈';
  return '🥉';
}

function _badgeQuip(days) {
  if (days >= 60) return 'Absolutely legendary.';
  if (days >= 30) return 'A whole month. Wow.';
  if (days >= 14) return 'Two weeks strong!';
  return 'The streak begins.';
}

function _escape(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// ── Scoped styles ─────────────────────────────────────────────────────────────

function _injectDashboardStyles() {
  if (document.getElementById('style-dashboard')) return;
  const style = document.createElement('style');
  style.id = 'style-dashboard';
  style.textContent = `
    /* ── Dashboard max-width ── */
    #view-dashboard { max-width: 940px; }

    /* ── Page header ── */
    .dash-header {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      margin-bottom: var(--space-4);
      flex-wrap: wrap;
      gap: var(--space-4);
    }
    .dash-title {
      font-family: var(--font-display);
      font-style: italic;
      font-size: var(--text-3xl);
      font-weight: 700;
      color: var(--color-text);
      margin-bottom: var(--space-1);
    }
    .dash-subtitle {
      color: var(--color-text-muted);
      font-size: var(--text-sm);
      margin-bottom: 0;
    }

    /* ── Alert banners ── */
    .dash-banner {
      display: flex;
      align-items: center;
      gap: var(--space-3);
      padding: var(--space-3) var(--space-4);
      border-radius: var(--radius-md);
      margin-bottom: var(--space-4);
      font-size: var(--text-sm);
      flex-wrap: wrap;
    }
    .dash-banner--warning {
      background: var(--color-warning-bg);
      border: 1px solid rgba(245,158,11,0.3);
      color: #fcd34d;
    }
    .dash-banner--info {
      background: var(--color-primary-light);
      border: 1px solid rgba(59,126,248,0.3);
      color: #93c5fd;
    }
    .dash-banner__tag {
      display: inline-block;
      background: rgba(255,255,255,0.08);
      border-radius: var(--radius-sm);
      padding: 1px 8px;
      margin-left: var(--space-2);
      font-weight: 600;
      color: var(--color-text);
    }

    /* ── Witty quip bar ── */
    .dash-quip {
      background: linear-gradient(135deg, rgba(59,126,248,0.08), rgba(212,168,71,0.06));
      border: 1px solid var(--color-border-subtle);
      border-radius: var(--radius-md);
      padding: var(--space-3) var(--space-4);
      font-size: var(--text-sm);
      color: var(--color-text-muted);
      margin-bottom: var(--space-6);
      display: flex;
      align-items: center;
      gap: var(--space-2);
      font-style: italic;
    }
    .dash-quip--gentle {
      background: rgba(122,144,181,0.05);
    }
    .dash-quip__text {
      flex: 1;
      color: var(--color-text-muted);
    }

    /* ── Stat cards ── */
    .dash-cards {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
      gap: var(--space-4);
      margin-bottom: var(--space-6);
    }
    .dash-card {
      background: var(--color-surface);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-lg);
      padding: var(--space-5);
      display: flex;
      align-items: flex-start;
      gap: var(--space-3);
      transition: border-color 0.2s, box-shadow 0.2s;
    }
    .dash-card:hover {
      border-color: var(--color-border-subtle);
      box-shadow: 0 4px 24px rgba(0,0,0,0.25);
    }
    .dash-card--streak {
      border-color: rgba(249,115,22,0.35);
      background: linear-gradient(135deg, var(--color-surface), rgba(249,115,22,0.05));
    }
    .dash-card--warning {
      border-color: rgba(245,158,11,0.3);
      background: linear-gradient(135deg, var(--color-surface), var(--color-warning-bg));
    }
    .dash-card__icon {
      font-size: 1.75rem;
      line-height: 1;
      flex-shrink: 0;
    }
    .dash-card__icon--flame {
      animation: flame-flicker 1.6s ease-in-out infinite;
      display: inline-block;
      will-change: transform;
    }
    .dash-card__body { flex: 1; min-width: 0; }
    .dash-card__value {
      font-size: var(--text-2xl);
      font-weight: 700;
      color: var(--color-text);
      line-height: 1.1;
    }
    .dash-card__denom {
      font-size: var(--text-lg);
      font-weight: 400;
      color: var(--color-text-muted);
    }
    .dash-card__unit {
      font-size: var(--text-sm);
      font-weight: 400;
      color: var(--color-text-muted);
    }
    .dash-card__label {
      font-size: var(--text-xs);
      color: var(--color-text-muted);
      margin-top: var(--space-1);
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }
    .dash-card__sub {
      font-size: var(--text-xs);
      color: var(--color-text-faint);
      margin-top: 2px;
    }
    .dash-card__sub strong { color: var(--color-text-muted); }
    .dash-card__cta { margin-top: var(--space-1); }
    .dash-card__tags { margin-top: var(--space-2); display: flex; flex-wrap: wrap; gap: 4px; }
    .dash-card__bar {
      width: 100%;
      height: 3px;
      background: var(--color-border);
      border-radius: 2px;
      margin-top: var(--space-3);
      overflow: hidden;
    }
    .dash-card__bar-fill {
      height: 100%;
      background: var(--color-primary);
      border-radius: 2px;
      transition: width 0.5s ease;
    }

    /* ── Sections ── */
    .dash-section { margin-bottom: var(--space-8); }
    .dash-section__title {
      font-family: var(--font-display);
      font-style: italic;
      font-size: var(--text-xl);
      font-weight: 600;
      margin-bottom: var(--space-3);
      padding-bottom: var(--space-2);
      border-bottom: 1px solid var(--color-border);
      color: var(--color-text);
    }

    /* ── Achievement badges ── */
    .dash-badges { display: flex; flex-wrap: wrap; gap: var(--space-3); }
    .dash-badge {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 2px;
      background: var(--color-surface);
      border: 1px solid var(--color-border-subtle);
      border-radius: var(--radius-lg);
      padding: var(--space-3) var(--space-5);
      min-width: 88px;
      text-align: center;
      transition: border-color 0.2s, box-shadow 0.2s;
    }
    .dash-badge:hover {
      border-color: var(--color-gold-dark);
      box-shadow: 0 0 0 3px var(--color-gold-glow);
    }
    .dash-badge__icon { font-size: 1.75rem; }
    .dash-badge__days {
      font-size: var(--text-xs);
      font-weight: 700;
      color: var(--color-gold);
      letter-spacing: 0.04em;
    }
    .dash-badge__quip {
      font-size: 10px;
      color: var(--color-text-faint);
      font-style: italic;
    }

    /* ── Session list ── */
    .dash-session-list { display: flex; flex-direction: column; gap: var(--space-2); }
    .dash-session {
      display: flex;
      align-items: center;
      gap: var(--space-3);
      background: var(--color-surface);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
      padding: var(--space-3) var(--space-4);
      flex-wrap: wrap;
      transition: border-color 0.15s;
    }
    .dash-session:hover { border-color: var(--color-border-subtle); }
    .dash-session--done { opacity: 0.5; }
    .dash-session--done .dash-session__subject { text-decoration: line-through; }
    .dash-session--rescheduled { border-left: 3px solid var(--color-warning); }
    .dash-session__time {
      font-variant-numeric: tabular-nums;
      font-size: var(--text-sm);
      color: var(--color-text-muted);
      min-width: 60px;
    }
    .dash-session__subject { flex: 1; font-weight: 500; color: var(--color-text); }
    .dash-session__pill {
      font-size: var(--text-xs);
      border-radius: 999px;
      padding: 2px 10px;
      font-weight: 600;
    }
    .dash-session__pill--rescue { background: var(--color-warning-bg); color: var(--color-warning); border: 1px solid rgba(245,158,11,0.3); }
    .dash-session__pill--done   { background: var(--color-success-bg); color: var(--color-success);  border: 1px solid rgba(34,197,94,0.3); }

    /* ── Exam list ── */
    .dash-exam-list { display: flex; flex-direction: column; gap: var(--space-2); }
    .dash-exam {
      display: flex;
      align-items: center;
      gap: var(--space-3);
      background: var(--color-surface);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
      padding: var(--space-3) var(--space-4);
      flex-wrap: wrap;
    }
    .dash-exam--urgent {
      border-left: 3px solid var(--color-error);
      background: var(--color-error-bg);
    }
    .dash-exam__date { font-size: var(--text-sm); color: var(--color-text-muted); min-width: 110px; }
    .dash-exam__name { flex: 1; font-weight: 600; color: var(--color-text); }
    .dash-exam__type { font-size: var(--text-xs); color: var(--color-text-faint); text-transform: capitalize; }

    /* ── Tags ── */
    .dash-tag {
      display: inline-block;
      font-size: var(--text-xs);
      border-radius: 999px;
      padding: 2px 10px;
      font-weight: 600;
    }
    .dash-tag--warning {
      background: var(--color-warning-bg);
      color: var(--color-warning);
      border: 1px solid rgba(245,158,11,0.25);
    }
    .dash-tag--urgent {
      background: var(--color-error-bg);
      color: var(--color-error);
      border: 1px solid rgba(240,82,82,0.25);
    }

    /* ── Quick links ── */
    .dash-quick-links { display: flex; flex-wrap: wrap; gap: var(--space-3); }
    .dash-quick-link {
      display: inline-flex;
      align-items: center;
      gap: var(--space-2);
      background: var(--color-surface);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
      padding: var(--space-2) var(--space-4);
      font-size: var(--text-sm);
      font-weight: 500;
      color: var(--color-text-muted);
      transition: color 0.15s, border-color 0.15s, background 0.15s;
    }
    .dash-quick-link:hover {
      background: var(--color-primary-light);
      border-color: rgba(59,126,248,0.4);
      color: var(--color-text);
    }

    /* ── Empty states ── */
    .dash-empty-state {
      padding: var(--space-5) var(--space-4);
      background: var(--color-surface);
      border: 1px dashed var(--color-border-subtle);
      border-radius: var(--radius-md);
    }
    .dash-empty-state__quip {
      font-size: var(--text-sm);
      color: var(--color-text-muted);
      font-style: italic;
      margin-bottom: var(--space-3);
    }
    .dash-empty-state__quip:last-child { margin-bottom: 0; }
    .dash-empty-state__actions { display: flex; gap: var(--space-3); flex-wrap: wrap; }

    /* ── Link style ── */
    .dash-link {
      color: var(--color-primary);
      text-decoration: underline;
      text-underline-offset: 2px;
    }
    .dash-link:hover { color: #93c5fd; }
  `;
  document.head.appendChild(style);
}
