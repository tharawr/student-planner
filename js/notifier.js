// notifier.js — Notification and toast service
// Implements: Requirements 8.1, 8.2, 8.3, 8.4, 8.5

const TOAST_DURATION_MS = 4000;

const notifier = {
  /** Initialise the notifier (request permission, schedule checks). */
  init() {
    // Full scheduling implementation deferred to a later task.
    // The toast container is defined in index.html.
  },

  /** Check for upcoming events and dispatch notifications. */
  checkUpcoming(uid) {
    // Implementation deferred to a later task.
  },

  /**
   * Show a transient toast message in #toast-container.
   * @param {string} message
   * @param {'info'|'success'|'warning'|'error'} [type]
   */
  toast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const icons = { info: 'ℹ️', success: '✅', warning: '⚠️', error: '❌' };

    const toast = document.createElement('div');
    toast.className = `toast toast--${type}`;
    toast.setAttribute('role', 'status');
    toast.setAttribute('aria-live', 'polite');
    toast.innerHTML = `
      <span aria-hidden="true">${icons[type] ?? 'ℹ️'}</span>
      <span>${_escapeHtml(message)}</span>
    `;

    container.appendChild(toast);

    // Auto-remove after TOAST_DURATION_MS
    setTimeout(() => {
      toast.style.transition = 'opacity 0.3s';
      toast.style.opacity    = '0';
      setTimeout(() => toast.remove(), 320);
    }, TOAST_DURATION_MS);
  },

  /**
   * Show a persistent banner inside #app.
   * @param {string} message
   * @param {'info'|'warning'|'error'} [type]
   */
  banner(message, type = 'info') {
    const app = document.getElementById('app');
    if (!app) return;

    // Remove any existing banner of the same type first.
    app.querySelector(`.notifier-banner--${type}`)?.remove();

    const banner = document.createElement('div');
    banner.className = `notifier-banner notifier-banner--${type}`;
    banner.setAttribute('role', 'alert');
    banner.innerHTML = `
      <span>${_escapeHtml(message)}</span>
      <button class="notifier-banner__close" type="button" aria-label="Dismiss">×</button>
    `;
    banner.querySelector('.notifier-banner__close').addEventListener('click', () => banner.remove());

    // Inject banner styles once
    if (!document.getElementById('style-notifier')) {
      const style = document.createElement('style');
      style.id = 'style-notifier';
      style.textContent = `
        .notifier-banner {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 1rem;
          padding: 0.75rem 1rem;
          font-size: 0.875rem;
          position: sticky;
          top: 0;
          z-index: 90;
        }
        .notifier-banner--info    { background: #eff6ff; border-bottom: 1px solid #93c5fd; color: #1e40af; }
        .notifier-banner--warning { background: #fef3c7; border-bottom: 1px solid #fbbf24; color: #92400e; }
        .notifier-banner--error   { background: #fee2e2; border-bottom: 1px solid #fca5a5; color: #991b1b; }
        .notifier-banner__close {
          background: none;
          border: none;
          cursor: pointer;
          font-size: 1.25rem;
          line-height: 1;
          color: inherit;
          opacity: 0.6;
          padding: 0 4px;
        }
        .notifier-banner__close:hover { opacity: 1; }
      `;
      document.head.appendChild(style);
    }

    app.prepend(banner);
  },

  /** Request browser notification permission. */
  async requestPermission() {
    if (typeof Notification === 'undefined') return 'unsupported';
    if (Notification.permission === 'default') {
      return await Notification.requestPermission();
    }
    return Notification.permission;
  },
};

function _escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export default notifier;
