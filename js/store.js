// store.js — localStorage wrapper with srm: namespace
// Implements: Requirements 1.1, 2.1

const store = {
  /**
   * Retrieve a value from localStorage.
   * Returns the parsed value, or null if the key is absent or the JSON is corrupt.
   * @param {string} key
   * @returns {any|null}
   */
  get(key) {
    try {
      const raw = localStorage.getItem(key);
      if (raw === null) return null;
      return JSON.parse(raw);
    } catch {
      return null;
    }
  },

  /**
   * Persist a value to localStorage as JSON.
   * @param {string} key
   * @param {any} value
   */
  set(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  },

  /**
   * Remove a key from localStorage.
   * @param {string} key
   */
  remove(key) {
    localStorage.removeItem(key);
  },

  // ── Per-user helpers ──────────────────────────────────────────────────────

  /**
   * Retrieve a namespaced value for a specific user and domain.
   * Key format: `srm:{domain}:{uid}`
   *
   * @param {string} uid
   * @param {string} domain  e.g. 'profile', 'subjects', 'schedule'
   * @returns {any|null}
   */
  getForUser(uid, domain) {
    return store.get(`srm:${domain}:${uid}`);
  },

  /**
   * Persist a namespaced value for a specific user and domain.
   * Key format: `srm:{domain}:{uid}`
   *
   * @param {string} uid
   * @param {string} domain
   * @param {any} value
   */
  setForUser(uid, domain, value) {
    store.set(`srm:${domain}:${uid}`, value);
  },

  /**
   * Remove a namespaced key for a specific user and domain.
   * @param {string} uid
   * @param {string} domain
   */
  removeForUser(uid, domain) {
    store.remove(`srm:${domain}:${uid}`);
  },

  /**
   * Return all localStorage keys that belong to a given user.
   * Matches keys of the form `srm:*:{uid}`.
   *
   * @param {string} uid
   * @returns {string[]}
   */
  getAllKeysForUser(uid) {
    const keys = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key !== null && key.startsWith('srm:') && key.endsWith(`:${uid}`)) {
        keys.push(key);
      }
    }
    return keys;
  },

  /**
   * Remove every localStorage key that belongs to a given user.
   * Useful for logout and account deletion.
   *
   * @param {string} uid
   */
  clearUser(uid) {
    // Collect first to avoid mutating the store while iterating it.
    const keys = store.getAllKeysForUser(uid);
    for (const key of keys) {
      localStorage.removeItem(key);
    }
  },
};

export default store;
