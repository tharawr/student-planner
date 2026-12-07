/**
 * store.test.js — Browser unit tests for store.js
 *
 * Usage (from a test HTML page or the browser console):
 *   import { runTests } from './store.test.js';
 *   const { passed, failed } = await runTests();
 *
 * Validates: Requirements 1.1, 2.1
 */

import store from './store.js';

// ── Minimal assert helper ─────────────────────────────────────────────────────

/**
 * @param {boolean} condition
 * @param {string}  message
 * @throws {Error} when condition is falsy
 */
function assert(condition, message) {
  if (!condition) {
    throw new Error(`Assertion failed: ${message}`);
  }
}

// ── Individual tests ──────────────────────────────────────────────────────────

const TESTS = [
  {
    name: 'Round-trip fidelity: set then get returns the original value',
    keys: ['test:rt'],
    run() {
      store.set('test:rt', { a: 1, b: [2, 3], c: true, d: null });
      const result = store.get('test:rt');
      assert(result !== null, 'get should return an object, not null');
      assert(result.a === 1, 'property a should be 1');
      assert(Array.isArray(result.b) && result.b[0] === 2 && result.b[1] === 3,
        'property b should be [2, 3]');
      assert(result.c === true, 'property c should be true');
      assert(result.d === null, 'property d should be null');
    },
  },

  {
    name: 'Missing key returns null',
    keys: [],
    run() {
      // Ensure the key definitely does not exist.
      localStorage.removeItem('test:missing');
      assert(store.get('test:missing') === null,
        'get on absent key should return null');
    },
  },

  {
    name: 'Corrupt JSON returns null',
    keys: ['test:corrupt'],
    run() {
      // Bypass store.set to inject invalid JSON directly.
      localStorage.setItem('test:corrupt', '{bad json}');
      assert(store.get('test:corrupt') === null,
        'get on corrupt JSON should return null, not throw');
    },
  },

  {
    name: 'Namespace isolation: two UIDs with the same domain are independent',
    keys: ['srm:profile:uid1', 'srm:profile:uid2'],
    run() {
      store.setForUser('uid1', 'profile', { x: 1 });
      store.setForUser('uid2', 'profile', { x: 2 });

      const v1 = store.getForUser('uid1', 'profile');
      const v2 = store.getForUser('uid2', 'profile');

      assert(v1 !== null, 'uid1 profile should not be null');
      assert(v2 !== null, 'uid2 profile should not be null');
      assert(v1.x === 1, 'uid1 profile.x should be 1');
      assert(v2.x === 2, 'uid2 profile.x should be 2');
      assert(v1.x !== v2.x, 'the two users should have distinct profile values');
    },
  },

  {
    name: 'remove deletes the key so subsequent get returns null',
    keys: ['test:rem'],
    run() {
      store.set('test:rem', 'val');
      assert(store.get('test:rem') === 'val',
        'value should be retrievable before removal');
      store.remove('test:rem');
      assert(store.get('test:rem') === null,
        'get after remove should return null');
    },
  },

  {
    name: 'clearUser removes only that user\'s keys, not other users\' keys',
    keys: [
      'srm:subjects:userA',
      'srm:streak:userA',
      'srm:settings:userA',
      'srm:subjects:userB',
    ],
    run() {
      store.setForUser('userA', 'subjects', [{ id: '1' }]);
      store.setForUser('userA', 'streak', { current: 3 });
      store.setForUser('userA', 'settings', { notificationLeadDays: 1 });
      store.setForUser('userB', 'subjects', [{ id: '2' }]);

      store.clearUser('userA');

      assert(store.getForUser('userA', 'subjects') === null,
        'userA subjects should be gone after clearUser');
      assert(store.getForUser('userA', 'streak') === null,
        'userA streak should be gone after clearUser');
      assert(store.getForUser('userA', 'settings') === null,
        'userA settings should be gone after clearUser');

      const userBSubjects = store.getForUser('userB', 'subjects');
      assert(userBSubjects !== null,
        'userB subjects should still exist after clearing userA');
      assert(Array.isArray(userBSubjects) && userBSubjects[0].id === '2',
        'userB subjects data should be intact');
    },
  },
];

// ── Test runner ───────────────────────────────────────────────────────────────

/**
 * Run all store tests.
 *
 * Each test declares the localStorage keys it touches; they are cleaned up
 * both before and after the test to guarantee isolation regardless of order.
 *
 * @returns {{ passed: number, failed: number }}
 */
export async function runTests() {
  let passed = 0;
  let failed = 0;

  for (const test of TESTS) {
    // Pre-clean: remove any leftover state from a previous failed run.
    for (const key of test.keys) {
      localStorage.removeItem(key);
    }

    try {
      test.run();
      passed++;
      console.log(`PASS: ${test.name}`);
    } catch (err) {
      failed++;
      console.error(`FAIL: ${test.name}`, err);
    } finally {
      // Post-clean: always restore the store to a clean state.
      for (const key of test.keys) {
        localStorage.removeItem(key);
      }
    }
  }

  console.log(`\nResults: ${passed} passed, ${failed} failed`);
  return { passed, failed };
}

// Auto-run when the script is executed directly (not imported as a dependency).
// This makes it easy to drop a <script type="module" src="store.test.js"> into
// a test HTML page and see results in the console immediately.
if (typeof window !== 'undefined') {
  runTests();
}
