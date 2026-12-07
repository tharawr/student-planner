// router.js — hash-based SPA router
// Implements: Requirements 1.4, 1.6, 11.1, 11.2

import auth from './auth.js';

/** Map each hash to the section ID it controls. */
const SECTION_MAP = {
  '#login':      'view-login',
  '#dashboard':  'view-dashboard',
  '#schedule':   'view-schedule',
  '#calendar':   'view-calendar',
  '#progress':   'view-progress',
  '#subjects':   'view-subjects',
  '#profile':    'view-profile',
  '#repository': 'view-repository',
  '#settings':   'view-settings',
};

const router = {
  /** @type {Map<string, Function>} */
  _routes: new Map(),

  /**
   * Register a render function for a given hash.
   * @param {string}   hash      e.g. '#dashboard'
   * @param {Function} renderFn  called whenever the route becomes active
   */
  register(hash, renderFn) {
    this._routes.set(hash, renderFn);
  },

  /**
   * Programmatically navigate to a hash.
   * @param {string} hash
   */
  navigate(hash) {
    location.hash = hash;
  },

  /** Attach hashchange and DOMContentLoaded listeners. */
  init() {
    window.addEventListener('hashchange', () => this._resolve());
    window.addEventListener('DOMContentLoaded', () => this._resolve());

    // If the DOM is already loaded (module evaluated after DOMContentLoaded),
    // resolve immediately.
    if (document.readyState === 'interactive' || document.readyState === 'complete') {
      this._resolve();
    }
  },

  /**
   * Core routing logic:
   *  1. Determine the target hash (default #login if none).
   *  2. Auth-guard: redirect unauthenticated users to #login; redirect
   *     already-authenticated users away from #login to #dashboard.
   *  3. Show the matching <section>, hide all others.
   *  4. Update sidebar active state.
   *  5. Call the registered render function.
   */
  _resolve() {
    const hash = location.hash || '#login';
    const user = auth.currentUser();

    // Auth guards — these trigger another hashchange, so return early.
    if (hash !== '#login' && user === null) {
      location.hash = '#login';
      return;
    }
    if (hash === '#login' && user !== null) {
      location.hash = '#dashboard';
      return;
    }

    // Show the target section, hide every other section.
    for (const [sectionHash, sectionId] of Object.entries(SECTION_MAP)) {
      const el = document.getElementById(sectionId);
      if (!el) continue;
      if (sectionHash === hash) {
        el.classList.remove('view--hidden');
      } else {
        el.classList.add('view--hidden');
      }
    }

    // Update sidebar active state.
    this._updateNav(hash);

    // Call the registered render function (if any).
    const renderFn = this._routes.get(hash);
    if (typeof renderFn === 'function') {
      renderFn();
    }
  },

  /**
   * Toggle the `active` class on sidebar nav links to match the current hash.
   * Only `<a class="nav-link">` elements inside `#sidebar` are considered;
   * the logout button is a <button> and is never highlighted.
   * @param {string} hash
   */
  _updateNav(hash) {
    const sidebar = document.getElementById('sidebar');
    if (!sidebar) return;

    sidebar.querySelectorAll('a.nav-link').forEach((link) => {
      if (link.getAttribute('href') === hash) {
        link.classList.add('active');
        link.setAttribute('aria-current', 'page');
      } else {
        link.classList.remove('active');
        link.removeAttribute('aria-current');
      }
    });
  },
};

export default router;
