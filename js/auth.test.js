/**
 * auth.test.js — Browser unit tests for auth.js
 *
 * Usage (from a test HTML page):
 *   import { runTests } from './auth.test.js';
 *   const { passed, failed } = await runTests();
 *
 * Validates: Requirements 1.1, 1.2, 1.3, 1.4, 1.5, 1.6
 */

import auth from './auth.js';

// ── Minimal assert helper ─────────────────────────────────────────────────────

/**
 * @param {boolean} condition
 * @param {string}  message
 * @throws {Error} when condition is falsy
 */
function assert(condition, message) {
  if (!condition) throw new Error(`Assertion failed: ${message}`);
}

// ── Helpers ───────────────────────────────────────────────────────────────────

const USERS_KEY   = 'srm:users';
const SESSION_KEY = 'srm:session';

/**
 * Remove every test-created username from srm:users.
 * @param {string[]} usernames
 */
function cleanupUsers(usernames) {
  const users = JSON.parse(localStorage.getItem(USERS_KEY) ?? '{}');
  for (const u of usernames) {
    delete users[u];
  }
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
}

/**
 * Clear the active session from sessionStorage.
 */
function clearSession() {
  sessionStorage.removeItem(SESSION_KEY);
}

// ── Tests ─────────────────────────────────────────────────────────────────────

const TESTS = [
  // 1. Register with valid credentials → ok: true
  {
    name: 'Valid registration returns ok: true',
    users: ['test_valid_reg'],
    async run() {
      const result = await auth.register('test_valid_reg', 'securePass1');
      assert(result.ok === true, 'ok should be true for a valid registration');
      assert(result.error === null, 'error should be null on success');

      const stored = JSON.parse(localStorage.getItem(USERS_KEY) ?? '{}');
      assert(
        'test_valid_reg' in stored,
        'user should exist in srm:users after registration',
      );
      assert(
        typeof stored['test_valid_reg'].uid === 'string' &&
          stored['test_valid_reg'].uid.length > 0,
        'stored entry should have a non-empty uid',
      );
    },
  },

  // 2. Register duplicate username → ok: false, error mentions "taken"
  {
    name: 'Duplicate username registration returns ok: false with "taken" message',
    users: ['test_dup_user'],
    async run() {
      await auth.register('test_dup_user', 'firstPass1');
      const result = await auth.register('test_dup_user', 'secondPass2');
      assert(result.ok === false, 'ok should be false for a duplicate username');
      assert(
        typeof result.error === 'string' &&
          result.error.toLowerCase().includes('taken'),
        `error should mention "taken"; got: "${result.error}"`,
      );
    },
  },

  // 3. Register password < 8 chars → ok: false, error mentions password length
  {
    name: 'Short password (< 8 chars) registration returns ok: false',
    users: ['test_short_pw'],
    async run() {
      const result = await auth.register('test_short_pw', 'abc123');
      assert(result.ok === false, 'ok should be false for a short password');
      assert(
        typeof result.error === 'string' && result.error.length > 0,
        'error should be a non-empty string',
      );
      const msgLower = result.error.toLowerCase();
      const mentionsLength =
        msgLower.includes('8') ||
        msgLower.includes('eight') ||
        msgLower.includes('password') ||
        msgLower.includes('short') ||
        msgLower.includes('character');
      assert(
        mentionsLength,
        `error should mention password length; got: "${result.error}"`,
      );
    },
  },

  // 4. Login with correct credentials → ok: true, sessionStorage has srm:session
  {
    name: 'Login with correct credentials sets srm:session in sessionStorage',
    users: ['test_login_ok'],
    async run() {
      clearSession();
      await auth.register('test_login_ok', 'correctPass9');
      const result = await auth.login('test_login_ok', 'correctPass9');
      assert(result.ok === true, 'ok should be true for correct credentials');
      assert(result.uid !== null, 'uid should be returned on successful login');

      const raw = sessionStorage.getItem(SESSION_KEY);
      assert(raw !== null, 'srm:session should exist in sessionStorage after login');

      const session = JSON.parse(raw);
      assert(
        typeof session.token === 'string' && session.token.length > 0,
        'session should contain a non-empty token',
      );
      assert(session.uid === result.uid, 'session uid should match returned uid');
      assert(
        session.username === 'test_login_ok',
        'session username should match the logged-in user',
      );
    },
  },

  // 5. Login with wrong password → ok: false, generic error message
  {
    name: 'Login with wrong password returns generic error',
    users: ['test_wrong_pw'],
    async run() {
      clearSession();
      await auth.register('test_wrong_pw', 'correctPass9');
      const result = await auth.login('test_wrong_pw', 'wrongPassword');
      assert(result.ok === false, 'ok should be false for wrong password');
      assert(
        result.error === 'Invalid username or password',
        `error must be exactly "Invalid username or password"; got: "${result.error}"`,
      );
    },
  },

  // 6. currentUser() after login returns { uid, username }
  {
    name: 'currentUser() after login returns { uid, username }',
    users: ['test_current_user'],
    async run() {
      clearSession();
      await auth.register('test_current_user', 'myPassword1');
      const loginResult = await auth.login('test_current_user', 'myPassword1');
      assert(loginResult.ok === true, 'login must succeed before testing currentUser');

      const user = auth.currentUser();
      assert(user !== null, 'currentUser() should not return null after login');
      assert(
        user.uid === loginResult.uid,
        `currentUser uid (${user.uid}) should match login uid (${loginResult.uid})`,
      );
      assert(
        user.username === 'test_current_user',
        `currentUser username should be "test_current_user"; got "${user.username}"`,
      );
    },
  },

  // 7. logout() → currentUser() returns null, sessionStorage cleared
  {
    name: 'logout() clears session and currentUser() returns null',
    users: ['test_logout'],
    async run() {
      clearSession();
      await auth.register('test_logout', 'logoutPass1');
      await auth.login('test_logout', 'logoutPass1');

      assert(auth.currentUser() !== null, 'currentUser should be set before logout');

      auth.logout();

      assert(
        sessionStorage.getItem(SESSION_KEY) === null,
        'srm:session should be absent from sessionStorage after logout',
      );
      assert(
        auth.currentUser() === null,
        'currentUser() should return null after logout',
      );
    },
  },

  // 8. Hash comparison consistency: same password → same hash
  {
    name: 'Hashing the same password twice produces identical hashes',
    users: ['test_hash_a', 'test_hash_b'],
    async run() {
      // Register two accounts with the same password.
      await auth.register('test_hash_a', 'sharedSecret');
      await auth.register('test_hash_b', 'sharedSecret');

      const users = JSON.parse(localStorage.getItem(USERS_KEY) ?? '{}');
      const hashA = users['test_hash_a'].passwordHash;
      const hashB = users['test_hash_b'].passwordHash;

      assert(
        typeof hashA === 'string' && hashA.length > 0,
        'hash for test_hash_a should be a non-empty string',
      );
      assert(
        hashA === hashB,
        `same password must produce identical hashes; got "${hashA}" vs "${hashB}"`,
      );

      // And a different password must produce a different hash.
      // Re-register test_hash_a with a different password to compare hashes.
      cleanupUsers(['test_hash_a']);
      await auth.register('test_hash_a', 'differentSecret');
      const users2 = JSON.parse(localStorage.getItem(USERS_KEY) ?? '{}');
      const hashDiff = users2['test_hash_a']?.passwordHash;

      assert(
        hashDiff !== hashA,
        'a different password should produce a different hash',
      );
    },
  },
];

// ── Test runner ───────────────────────────────────────────────────────────────

/**
 * Run all auth tests.
 *
 * Each test declares which usernames it creates; they are removed from
 * `srm:users` both before and after execution for full isolation.
 * The session is also cleared after every test.
 *
 * @returns {Promise<{ passed: number, failed: number }>}
 */
export async function runTests() {
  let passed = 0;
  let failed = 0;

  for (const test of TESTS) {
    // Pre-clean: remove any leftover state from prior runs.
    cleanupUsers(test.users);
    clearSession();

    try {
      await test.run();
      passed++;
      console.log(`PASS: ${test.name}`);
    } catch (err) {
      failed++;
      console.error(`FAIL: ${test.name}`, err);
    } finally {
      // Post-clean: always restore a clean state regardless of outcome.
      cleanupUsers(test.users);
      clearSession();
    }
  }

  console.log(`\nResults: ${passed} passed, ${failed} failed`);
  return { passed, failed };
}

// Auto-run when loaded directly (drop a <script type="module" src="auth.test.js">
// into a test page and results appear in the console immediately).
if (typeof window !== 'undefined') {
  runTests();
}
