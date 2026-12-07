// ui/login.js — Login / Register view
// Implements: Requirements 1.1, 1.2, 1.3, 1.4, 1.5

import auth   from '../auth.js';
import router from '../router.js';

/** Render the login/register view into #view-login. */
export async function render() {
  const container = document.getElementById('view-login');
  if (!container) return;

  container.innerHTML = `
    <div class="auth-shell">
      <div class="auth-card">
        <div class="auth-brand">
          <span class="auth-brand__icon" aria-hidden="true">🎓</span>
          <h1 class="auth-brand__title">Student Record<br>Management</h1>
          <p class="auth-brand__sub">Your syllabus, your schedule, your story.</p>
        </div>

        <!-- Tab switcher -->
        <div class="auth-tabs" role="tablist" aria-label="Authentication mode">
          <button
            id="tab-login"
            class="auth-tab auth-tab--active"
            role="tab"
            aria-selected="true"
            aria-controls="panel-login"
            type="button"
          >Log in</button>
          <button
            id="tab-register"
            class="auth-tab"
            role="tab"
            aria-selected="false"
            aria-controls="panel-register"
            type="button"
          >Register</button>
        </div>

        <!-- Login panel -->
        <div id="panel-login" role="tabpanel" aria-labelledby="tab-login">
          <form id="form-login" class="auth-form" novalidate>
            <div class="field">
              <label class="field__label field__label--required" for="login-username">Username</label>
              <input
                id="login-username"
                name="username"
                type="text"
                autocomplete="username"
                required
                aria-required="true"
                placeholder="Enter your username"
              />
              <span class="field__error" id="login-username-error" role="alert" aria-live="polite"></span>
            </div>
            <div class="field">
              <label class="field__label field__label--required" for="login-password">Password</label>
              <input
                id="login-password"
                name="password"
                type="password"
                autocomplete="current-password"
                required
                aria-required="true"
                placeholder="Enter your password"
              />
              <span class="field__error" id="login-password-error" role="alert" aria-live="polite"></span>
            </div>
            <div class="field__error auth-form__general-error" id="login-general-error" role="alert" aria-live="polite"></div>
            <button type="submit" class="btn btn-primary auth-form__submit" id="btn-login-submit">
              Log in
            </button>
          </form>
          <p class="auth-nudge">New here? Switch to <button class="auth-nudge__link" id="login-to-register" type="button">Register</button> — it takes 10 seconds.</p>
        </div>

        <!-- Register panel (hidden initially) -->
        <div id="panel-register" role="tabpanel" aria-labelledby="tab-register" hidden>
          <form id="form-register" class="auth-form" novalidate>
            <div class="field">
              <label class="field__label field__label--required" for="reg-username">Username</label>
              <input
                id="reg-username"
                name="username"
                type="text"
                autocomplete="username"
                required
                aria-required="true"
                placeholder="Choose a username"
              />
              <span class="field__error" id="reg-username-error" role="alert" aria-live="polite"></span>
            </div>
            <div class="field">
              <label class="field__label field__label--required" for="reg-password">Password</label>
              <input
                id="reg-password"
                name="password"
                type="password"
                autocomplete="new-password"
                required
                aria-required="true"
                minlength="8"
                placeholder="At least 8 characters"
              />
              <span class="field__error" id="reg-password-error" role="alert" aria-live="polite"></span>
            </div>
            <div class="field">
              <label class="field__label field__label--required" for="reg-confirm">Confirm Password</label>
              <input
                id="reg-confirm"
                name="confirm"
                type="password"
                autocomplete="new-password"
                required
                aria-required="true"
                placeholder="Repeat your password"
              />
              <span class="field__error" id="reg-confirm-error" role="alert" aria-live="polite"></span>
            </div>
            <div class="field__error auth-form__general-error" id="reg-general-error" role="alert" aria-live="polite"></div>
            <button type="submit" class="btn btn-primary auth-form__submit" id="btn-register-submit">
              Create account
            </button>
          </form>
          <p class="auth-nudge">Already have an account? <button class="auth-nudge__link" id="register-to-login" type="button">Log in</button></p>
        </div>
      </div>
    </div>
  `;

  _injectLoginStyles();
  _bindTabs();
  _bindLoginForm();
  _bindRegisterForm();

  // Cross-panel quick-switch links
  document.getElementById('login-to-register')?.addEventListener('click', () =>
    document.getElementById('tab-register').click()
  );
  document.getElementById('register-to-login')?.addEventListener('click', () =>
    document.getElementById('tab-login').click()
  );
}

// ── Tab switching ─────────────────────────────────────────────────────────────

function _bindTabs() {
  const tabLogin    = document.getElementById('tab-login');
  const tabRegister = document.getElementById('tab-register');
  const panelLogin  = document.getElementById('panel-login');
  const panelReg    = document.getElementById('panel-register');

  function activate(showTab, showPanel, hideTab, hidePanel) {
    showTab.classList.add('auth-tab--active');
    showTab.setAttribute('aria-selected', 'true');
    hideTab.classList.remove('auth-tab--active');
    hideTab.setAttribute('aria-selected', 'false');
    showPanel.removeAttribute('hidden');
    hidePanel.setAttribute('hidden', '');
  }

  tabLogin.addEventListener('click',    () => activate(tabLogin,    panelLogin, tabRegister, panelReg));
  tabRegister.addEventListener('click', () => activate(tabRegister, panelReg,  tabLogin,    panelLogin));
}

// ── Login form ────────────────────────────────────────────────────────────────

function _bindLoginForm() {
  const form      = document.getElementById('form-login');
  const btnSubmit = document.getElementById('btn-login-submit');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    _clearLoginErrors();

    const username = form.username.value.trim();
    const password = form.password.value;
    let valid = true;

    if (!username) { _setError('login-username', 'login-username-error', 'Username is required.'); valid = false; }
    if (!password) { _setError('login-password', 'login-password-error', 'Password is required.'); valid = false; }
    if (!valid) return;

    btnSubmit.disabled = true;
    btnSubmit.textContent = 'Logging in…';

    const result = await auth.login(username, password);
    if (result.ok) {
      router.navigate('#dashboard');
    } else {
      document.getElementById('login-general-error').textContent = result.error;
      btnSubmit.disabled = false;
      btnSubmit.textContent = 'Log in';
    }
  });
}

function _clearLoginErrors() {
  ['login-username-error', 'login-password-error', 'login-general-error'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.textContent = '';
  });
  ['login-username', 'login-password'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.removeAttribute('aria-invalid');
  });
}

// ── Register form ─────────────────────────────────────────────────────────────

function _bindRegisterForm() {
  const form      = document.getElementById('form-register');
  const btnSubmit = document.getElementById('btn-register-submit');

  document.getElementById('reg-password').addEventListener('input', (e) => {
    if (e.target.value && e.target.value.length < 8) {
      _setError('reg-password', 'reg-password-error', 'Password must be at least 8 characters.');
    } else {
      _clearField('reg-password', 'reg-password-error');
    }
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    _clearRegisterErrors();

    const username = form.username.value.trim();
    const password = form.password.value;
    const confirm  = form.confirm.value;
    let valid = true;

    if (!username) { _setError('reg-username', 'reg-username-error', 'Username is required.'); valid = false; }
    if (!password) {
      _setError('reg-password', 'reg-password-error', 'Password is required.'); valid = false;
    } else if (password.length < 8) {
      _setError('reg-password', 'reg-password-error', 'Password must be at least 8 characters.'); valid = false;
    }
    if (password && confirm !== password) {
      _setError('reg-confirm', 'reg-confirm-error', 'Passwords do not match.'); valid = false;
    }
    if (!valid) return;

    btnSubmit.disabled = true;
    btnSubmit.textContent = 'Creating account…';

    const result = await auth.register(username, password);
    if (result.ok) {
      const loginResult = await auth.login(username, password);
      if (loginResult.ok) {
        router.navigate('#dashboard');
      } else {
        document.getElementById('reg-general-error').textContent = 'Account created! Please log in.';
        document.getElementById('tab-login').click();
        btnSubmit.disabled = false;
        btnSubmit.textContent = 'Create account';
      }
    } else {
      document.getElementById('reg-general-error').textContent = result.error;
      btnSubmit.disabled = false;
      btnSubmit.textContent = 'Create account';
    }
  });
}

function _clearRegisterErrors() {
  ['reg-username-error', 'reg-password-error', 'reg-confirm-error', 'reg-general-error'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.textContent = '';
  });
  ['reg-username', 'reg-password', 'reg-confirm'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.removeAttribute('aria-invalid');
  });
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function _setError(inputId, errorId, message) {
  const input = document.getElementById(inputId);
  const error = document.getElementById(errorId);
  if (input) { input.setAttribute('aria-invalid', 'true'); input.setAttribute('aria-describedby', errorId); }
  if (error) error.textContent = message;
}

function _clearField(inputId, errorId) {
  const input = document.getElementById(inputId);
  const error = document.getElementById(errorId);
  if (input) input.removeAttribute('aria-invalid');
  if (error) error.textContent = '';
}

// ── Scoped styles ─────────────────────────────────────────────────────────────

function _injectLoginStyles() {
  if (document.getElementById('style-login')) return;
  const style = document.createElement('style');
  style.id = 'style-login';
  style.textContent = `
    /* Login view fills the entire main area */
    #view-login {
      min-height: 100dvh;
      display: flex;
      align-items: stretch;
      background: var(--color-canvas);
    }

    .auth-shell {
      flex: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: var(--space-6);
      /* Subtle radial glow behind the card */
      background: radial-gradient(ellipse 60% 50% at 50% 50%,
        rgba(59,126,248,0.07) 0%, transparent 70%);
    }

    /* Glassmorphism card */
    .auth-card {
      width: 100%;
      max-width: 440px;
      background: rgba(17, 28, 51, 0.72);
      backdrop-filter: blur(24px);
      -webkit-backdrop-filter: blur(24px);
      border: 1px solid rgba(212,168,71,0.18);
      border-radius: var(--radius-xl);
      padding: var(--space-8) var(--space-8) var(--space-6);
      box-shadow:
        0 4px 6px rgba(0,0,0,0.3),
        0 24px 60px rgba(0,0,0,0.5),
        inset 0 1px 0 rgba(255,255,255,0.05);
    }

    /* Brand block */
    .auth-brand {
      text-align: center;
      margin-bottom: var(--space-6);
    }
    .auth-brand__icon {
      font-size: 2.75rem;
      display: block;
      margin-bottom: var(--space-3);
    }
    .auth-brand__title {
      font-family: var(--font-display);
      font-style: italic;
      font-weight: 700;
      font-size: var(--text-2xl);
      color: var(--color-text);
      line-height: 1.2;
      margin-bottom: var(--space-2);
    }
    .auth-brand__sub {
      font-size: var(--text-sm);
      color: var(--color-gold);
      font-style: italic;
      opacity: 0.85;
      margin-bottom: 0;
    }

    /* Tabs */
    .auth-tabs {
      display: flex;
      border-bottom: 1px solid var(--color-border-subtle);
      margin-bottom: var(--space-6);
    }
    .auth-tab {
      flex: 1;
      padding: var(--space-2) var(--space-4);
      background: none;
      border: none;
      border-bottom: 2px solid transparent;
      margin-bottom: -1px;
      font-family: var(--font-body);
      font-size: var(--text-sm);
      font-weight: 600;
      color: var(--color-text-muted);
      cursor: pointer;
      transition: color 0.15s, border-color 0.15s;
      letter-spacing: 0.02em;
    }
    .auth-tab:hover { color: var(--color-text); }
    .auth-tab--active {
      color: var(--color-gold-light);
      border-bottom-color: var(--color-gold);
    }

    /* Form */
    .auth-form { display: flex; flex-direction: column; }
    .auth-form__submit {
      width: 100%;
      margin-top: var(--space-2);
      padding: var(--space-3);
      font-size: var(--text-base);
      letter-spacing: 0.02em;
    }
    .auth-form__general-error {
      margin-bottom: var(--space-2);
      min-height: 1.25rem;
      font-size: var(--text-sm);
    }

    /* Witty cross-panel nudge */
    .auth-nudge {
      text-align: center;
      font-size: var(--text-xs);
      color: var(--color-text-faint);
      margin-top: var(--space-4);
      margin-bottom: 0;
    }
    .auth-nudge__link {
      background: none;
      border: none;
      color: var(--color-gold);
      font-size: var(--text-xs);
      font-family: var(--font-body);
      cursor: pointer;
      text-decoration: underline;
      text-underline-offset: 2px;
      padding: 0;
    }
    .auth-nudge__link:hover { color: var(--color-gold-light); }
  `;
  document.head.appendChild(style);
}
