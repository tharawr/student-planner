// auth.js — registration, login, session management
// Implements: Requirements 1.1, 1.2, 1.3, 1.4, 1.5, 1.6

import store from './store.js';

// ── Hashing ───────────────────────────────────────────────────────────────────

/**
 * djb2 fallback hash (non-secure contexts).
 * Returns a hex string.
 * @param {string} password
 * @returns {string}
 */
function djb2Hash(password) {
  let h = 5381;
  for (const c of password) h = ((h << 5) + h) + c.charCodeAt(0);
  return (h >>> 0).toString(16);
}

/**
 * Show a persistent insecure-context warning banner in document.body.
 * Idempotent: will not add a second banner if one already exists.
 */
function showInsecureBanner() {
  if (typeof document === 'undefined') return;
  if (document.getElementById('insecure-warning')) return;
  const banner = document.createElement('div');
  banner.id = 'insecure-warning';
  banner.setAttribute('role', 'alert');
  banner.style.cssText =
    'position:fixed;top:0;left:0;width:100%;background:#b91c1c;color:#fff;' +
    'padding:.6rem 1rem;font-size:.875rem;z-index:9999;text-align:center;';
  banner.textContent =
    '⚠ This page is served over an insecure connection. ' +
    'Password hashing has fallen back to a weaker algorithm. ' +
    'For full security, open the app via https://.';
  document.body.prepend(banner);
}

/**
 * Hash a password string.
 *
 * Uses SubtleCrypto (SHA-256) when available (secure contexts / https).
 * Falls back to djb2 on plain http, and displays an in-app warning banner.
 *
 * @param {string} password
 * @returns {Promise<string>} hex hash
 */
async function hashPassword(password) {
  const subtle =
    typeof window !== 'undefined' &&
    window.isSecureContext &&
    window.crypto?.subtle;

  if (subtle) {
    const encoded = new TextEncoder().encode(password);
    const buffer = await subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(buffer))
      .map(b => b.toString(16).padStart(2, '0'))
      .join('');
  }

  // Non-secure context: use djb2 and warn the user.
  showInsecureBanner();
  return djb2Hash(password);
}

// ── Auth API ─────────────────────────────────────────────────────────────────

const USERS_KEY   = 'srm:users';
const SESSION_KEY = 'srm:session';

const auth = {
  /**
   * Register a new user.
   *
   * Validates:
   *   - Username is not already taken (Requirement 1.2)
   *   - Password is at least 8 characters (Requirement 1.3)
   *
   * On success, stores the hex-encoded SHA-256 (or djb2) hash in
   * `srm:users` and returns `{ ok: true, error: null }`.
   *
   * @param {string} username
   * @param {string} password
   * @returns {Promise<{ ok: boolean, error: string|null }>}
   */
  async register(username, password) {
    if (!username || typeof username !== 'string') {
      return { ok: false, error: 'Username is required.' };
    }

    if (!password || password.length < 8) {
      return {
        ok: false,
        error: 'Password must be at least 8 characters long.',
      };
    }

    const users = store.get(USERS_KEY) ?? {};

    if (Object.prototype.hasOwnProperty.call(users, username)) {
      return { ok: false, error: 'That username is already taken.' };
    }

    const uid          = crypto.randomUUID();
    const passwordHash = await hashPassword(password);
    const createdAt    = new Date().toISOString();

    users[username] = { passwordHash, uid, createdAt };
    store.set(USERS_KEY, users);

    return { ok: true, error: null };
  },

  /**
   * Log in an existing user.
   *
   * Hashes the supplied password and compares it to the stored hash.
   * On success, writes `{ token, uid, username }` to `sessionStorage`
   * under `srm:session` and returns `{ ok: true, uid, error: null }`.
   *
   * Always returns the same generic error message on failure so as not
   * to reveal which field is wrong (Requirement 1.5).
   *
   * @param {string} username
   * @param {string} password
   * @returns {Promise<{ ok: boolean, uid: string|null, error: string|null }>}
   */
  async login(username, password) {
    const GENERIC_ERROR = 'Invalid username or password';

    const users = store.get(USERS_KEY) ?? {};
    const record = users[username];

    if (!record) {
      return { ok: false, uid: null, error: GENERIC_ERROR };
    }

    const hash = await hashPassword(password);

    if (hash !== record.passwordHash) {
      return { ok: false, uid: null, error: GENERIC_ERROR };
    }

    const token = crypto.randomUUID();
    const session = { token, uid: record.uid, username };
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));

    return { ok: true, uid: record.uid, error: null };
  },

  /**
   * Log out the current user.
   *
   * Removes `srm:session` from `sessionStorage` and redirects to `#login`.
   * Requirements: 1.6
   */
  logout() {
    sessionStorage.removeItem(SESSION_KEY);
    if (typeof window !== 'undefined') {
      window.location.hash = '#login';
    }
  },

  /**
   * Return the currently logged-in user, or null if no session exists.
   *
   * Reads `srm:session` from `sessionStorage`.
   * Requirements: 1.4
   *
   * @returns {{ uid: string, username: string }|null}
   */
  currentUser() {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    try {
      const { uid, username } = JSON.parse(raw);
      if (!uid || !username) return null;
      return { uid, username };
    } catch {
      return null;
    }
  },
};

export default auth;
