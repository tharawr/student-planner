// app.js — SPA entry point
// Implements: Requirements 1.4, 1.6, 11.1, 11.2

import router   from './router.js';
import auth     from './auth.js';
import notifier from './notifier.js';
import streak   from './streak.js';

// ── View render functions ─────────────────────────────────────────────────────

import { render as renderLogin      } from './ui/login.js';
import { render as renderDashboard  } from './ui/dashboard.js';
import { render as renderSchedule   } from './ui/schedule.js';
import { render as renderCalendar   } from './ui/calendar.js';
import { render as renderProgress   } from './ui/progress.js';
import { render as renderSubjects   } from './ui/subjects.js';
import { render as renderProfile    } from './ui/profile.js';
import { render as renderRepository } from './ui/repository.js';
import { render as renderSettings   } from './ui/settings.js';

// ── Shared styles (injected once) ─────────────────────────────────────────────

(function injectSharedStyles() {
  if (document.getElementById('style-shared')) return;
  const style = document.createElement('style');
  style.id = 'style-shared';
  style.textContent = `
    /* ── Reusable empty-state block ── */
    .view-empty {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
      padding: var(--space-10) var(--space-6);
      background: var(--color-surface);
      border: 1px dashed var(--color-border-subtle);
      border-radius: var(--radius-lg);
      max-width: 500px;
    }
    .view-empty__icon {
      font-size: 3rem;
      margin-bottom: var(--space-3);
    }
    .view-empty__title {
      font-family: var(--font-display);
      font-style: italic;
      font-size: var(--text-xl);
      font-weight: 700;
      margin-bottom: var(--space-2);
      color: var(--color-text);
    }
    .view-empty__desc {
      font-size: var(--text-sm);
      color: var(--color-text-muted);
      margin-bottom: var(--space-4);
      line-height: 1.6;
    }
    .view-empty__actions {
      display: flex;
      gap: var(--space-3);
      flex-wrap: wrap;
      justify-content: center;
    }

    /* ── Toast notifications ── */
    .toast {
      display: flex;
      align-items: flex-start;
      gap: var(--space-2);
      padding: var(--space-3) var(--space-4);
      border-radius: var(--radius-md);
      font-size: var(--text-sm);
      background: var(--color-surface);
      border: 1px solid var(--color-border-subtle);
      box-shadow: 0 8px 32px rgba(0,0,0,0.4);
      max-width: 360px;
      animation: toast-in 0.2s ease;
      color: var(--color-text);
    }
    .toast--success { border-left: 3px solid var(--color-success); }
    .toast--error   { border-left: 3px solid var(--color-error); }
    .toast--warning { border-left: 3px solid var(--color-warning); }
    .toast--info    { border-left: 3px solid var(--color-primary); }
    @keyframes toast-in {
      from { opacity: 0; transform: translateY(8px); }
      to   { opacity: 1; transform: translateY(0); }
    }

    /* ── Global streak pill (top-right of #app) ── */
    #streak-pill {
      position: fixed;
      top: var(--space-4);
      right: var(--space-6);
      z-index: 200;
      display: none;              /* hidden by default; shown when logged in */
      align-items: center;
      gap: 6px;
      background: rgba(249,115,22,0.12);
      border: 1px solid rgba(249,115,22,0.35);
      border-radius: 999px;
      padding: 5px 14px 5px 10px;
      font-family: var(--font-body);
      font-size: var(--text-sm);
      font-weight: 700;
      color: #fb923c;
      backdrop-filter: blur(8px);
      -webkit-backdrop-filter: blur(8px);
      animation: pill-pulse 2.4s ease-in-out infinite;
      cursor: default;
      user-select: none;
      pointer-events: none;        /* purely decorative — not a button */
    }
    #streak-pill.streak-pill--visible {
      display: flex;
    }
    #streak-pill__flame {
      display: inline-block;
      font-size: 1.1rem;
      animation: flame-flicker 1.6s ease-in-out infinite;
      will-change: transform, text-shadow;
    }
    #streak-pill__count {
      font-variant-numeric: tabular-nums;
    }
    #streak-pill__label {
      font-weight: 500;
      color: #fdba74;
      font-size: var(--text-xs);
      letter-spacing: 0.03em;
    }

    /* ── Section headings use Playfair Italic ── */
    .dash-section__title,
    .sch-header h1,
    .subj-header h1,
    .cal-header h1,
    .prog-header h1,
    .prof-section__title,
    .set-section__title {
      font-family: var(--font-display);
      font-style: italic;
    }
  `;
  document.head.appendChild(style);
})();

// ── Sidebar visibility tied to auth state ─────────────────────────────────────

function updateSidebarVisibility(hash) {
  const sidebar = document.getElementById('sidebar');
  if (!sidebar) return;
  if (hash === '#login') {
    sidebar.classList.add('sidebar--hidden');
  } else {
    sidebar.classList.remove('sidebar--hidden');
  }
}

// ── Sidebar greeting ─────────────────────────────────────────────────────────

function updateSidebarGreeting() {
  const greetingEl = document.getElementById('nav-greeting');
  const subEl      = document.getElementById('nav-greeting-sub');
  if (!greetingEl) return;

  const user = auth.currentUser();
  if (user) {
    greetingEl.textContent = `Hi, ${user.username}!`;
    if (subEl) subEl.textContent = 'Good to see you.';
  } else {
    greetingEl.textContent = '';
    if (subEl) subEl.textContent = '';
  }
}

// ── Global streak pill ────────────────────────────────────────────────────────

function _ensureStreakPill() {
  if (document.getElementById('streak-pill')) return;
  const pill = document.createElement('div');
  pill.id = 'streak-pill';
  pill.setAttribute('aria-label', 'Current study streak');
  pill.innerHTML = `
    <span id="streak-pill__flame" aria-hidden="true">🔥</span>
    <span id="streak-pill__count">0</span>
    <span id="streak-pill__label">day streak</span>
  `;
  document.body.appendChild(pill);
}

function updateStreakPill() {
  _ensureStreakPill();
  const pill     = document.getElementById('streak-pill');
  const countEl  = document.getElementById('streak-pill__count');
  const labelEl  = document.getElementById('streak-pill__label');
  if (!pill) return;

  const user = auth.currentUser();
  if (!user) {
    pill.classList.remove('streak-pill--visible');
    return;
  }

  const state = streak.getState(user.uid) ?? { current: 0 };
  countEl.textContent = state.current;
  labelEl.textContent = `day${state.current !== 1 ? 's' : ''} streak`;

  if (state.current > 0) {
    pill.classList.add('streak-pill--visible');
  } else {
    pill.classList.remove('streak-pill--visible');
  }
}

// ── Patch router._resolve ─────────────────────────────────────────────────────

const _originalResolve = router._resolve.bind(router);
router._resolve = function () {
  _originalResolve();
  const hash = location.hash || '#login';
  updateSidebarVisibility(hash);
  updateSidebarGreeting();
  updateStreakPill();
};

// ── Route registration ─────────────────────────────────────────────────────────

router.register('#login',      renderLogin);
router.register('#dashboard',  renderDashboard);
router.register('#schedule',   renderSchedule);
router.register('#calendar',   renderCalendar);
router.register('#progress',   renderProgress);
router.register('#subjects',   renderSubjects);
router.register('#profile',    renderProfile);
router.register('#repository', renderRepository);
router.register('#settings',   renderSettings);

// ── Logout button (Requirement 1.6) ───────────────────────────────────────────

document.getElementById('btn-logout').addEventListener('click', () => {
  auth.logout();
});

// ── Notifier initialisation ───────────────────────────────────────────────────

notifier.init();

// ── Start the router ──────────────────────────────────────────────────────────

router.init();
