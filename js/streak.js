// streak.js — Study-streak tracker
// Implements: Requirements 10.1, 10.2, 10.3, 10.4, 10.5

import store from './store.js';

const STREAK_DOMAIN = 'streak';
const BADGE_THRESHOLDS = [7, 14, 30, 60];

const streak = {
  /**
   * Evaluate today's study activity and update the streak counter.
   * Full auto-evaluation of missed days is deferred to a later task.
   * @param {string} uid
   */
  evaluate(uid) {
    const state    = streak.getState(uid);
    const today    = _todayStr();
    const schedule = store.getForUser(uid, 'schedule') ?? [];

    const todaySessions  = schedule.filter(s => s.date === today);
    const allDone        = todaySessions.length > 0 && todaySessions.every(s => s.completed);
    const yesterdayStr   = _offsetDate(-1);

    if (state.lastEvaluated === today) return; // already ran today

    if (allDone) {
      // Completed all sessions today — increment streak
      const consecutive = state.lastEvaluated === yesterdayStr ? state.current + 1 : 1;
      store.setForUser(uid, STREAK_DOMAIN, {
        ...state,
        current:       consecutive,
        longest:       Math.max(consecutive, state.longest ?? 0),
        lastEvaluated: today,
      });
    } else if (state.lastEvaluated && state.lastEvaluated < yesterdayStr) {
      // Missed a day — reset streak
      store.setForUser(uid, STREAK_DOMAIN, {
        ...state,
        current:       0,
        lastEvaluated: today,
      });
    }
  },

  /**
   * Return the current streak state for a user.
   * @param {string} uid
   * @returns {{ current: number, longest: number, badges: number[], lastEvaluated: string|null }}
   */
  getState(uid) {
    return store.getForUser(uid, STREAK_DOMAIN) ?? {
      current: 0,
      longest: 0,
      badges: [],
      lastEvaluated: null,
    };
  },

  /**
   * Check whether any badge thresholds have been crossed and persist new ones.
   * @param {string} uid
   */
  checkBadges(uid) {
    const state  = streak.getState(uid);
    const badges = state.badges ?? [];

    for (const threshold of BADGE_THRESHOLDS) {
      if (state.current >= threshold && !badges.includes(threshold)) {
        badges.push(threshold);
      }
    }

    if (badges.length !== (state.badges ?? []).length) {
      store.setForUser(uid, STREAK_DOMAIN, { ...state, badges });
    }
  },
};

function _todayStr() {
  return new Date().toISOString().slice(0, 10);
}

function _offsetDate(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export default streak;
