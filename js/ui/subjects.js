// ui/subjects.js — Subjects & Exams view
// Implements: Requirements 3.1, 3.2, 3.3, 3.4, 11.5

import auth      from '../auth.js';
import store     from '../store.js';
import scheduler from '../scheduler.js';

/** Render the subjects view into #view-subjects. */
export async function render() {
  const container = document.getElementById('view-subjects');
  if (!container) return;

  const user = auth.currentUser();
  if (!user) return;

  _injectStyles();

  const { uid } = user;
  const subjects = store.getForUser(uid, 'subjects') ?? [];
  const exams    = store.getForUser(uid, 'exams')    ?? [];

  container.innerHTML = `
    <div class="subj-header">
      <h1>Subjects</h1>
      <button class="btn btn-primary" id="btn-add-subject" type="button">+ Add Subject</button>
    </div>

    <!-- Add/Edit Subject Form (hidden by default) -->
    <div id="subject-form-wrap" class="subj-form-wrap" hidden>
      <form id="subject-form" class="subj-form" novalidate>
        <h2 id="subject-form-title" class="subj-form__title">Add Subject</h2>
        <input type="hidden" id="subj-id" />
        <div class="field">
          <label class="field__label field__label--required" for="subj-name">Subject Name</label>
          <input id="subj-name" type="text" placeholder="e.g. Data Structures" required />
          <span class="field__error" id="subj-name-error"></span>
        </div>
        <div class="field">
          <label class="field__label field__label--required" for="subj-difficulty">Difficulty (1–5)</label>
          <select id="subj-difficulty" required>
            <option value="">Select…</option>
            ${[1,2,3,4,5].map(n => `<option value="${n}">${n} — ${{1:'Very Easy',2:'Easy',3:'Medium',4:'Hard',5:'Very Hard'}[n]}</option>`).join('')}
          </select>
          <span class="field__error" id="subj-difficulty-error"></span>
        </div>
        <div class="field">
          <label class="field__label" for="subj-notes">Notes (optional)</label>
          <textarea id="subj-notes" rows="3" placeholder="Any extra notes…"></textarea>
        </div>
        <div class="subj-form__actions">
          <button type="submit" class="btn btn-primary" id="btn-subj-save">Save</button>
          <button type="button" class="btn btn-secondary" id="btn-subj-cancel">Cancel</button>
        </div>
      </form>
    </div>

    <!-- Subject list -->
    ${subjects.length === 0 ? `
      <div class="view-empty">
        <div class="view-empty__icon" aria-hidden="true">📚</div>
        <p class="view-empty__title">No subjects yet</p>
        <p class="view-empty__desc">Add your subjects, their difficulty, and upcoming exam dates to start generating a study schedule.</p>
      </div>
    ` : `
      <ul class="subj-list" role="list" id="subject-list">
        ${subjects.map(s => _renderSubject(s, exams)).join('')}
      </ul>
    `}
  `;

  _bindSubjectForm(uid, subjects, exams);
  _bindSubjectActions(uid);
  _bindExamActions(uid);
}

function _renderSubject(subject, exams) {
  const subjExams = exams.filter(e => e.subjectId === subject.id);
  const stars     = '★'.repeat(subject.difficulty) + '☆'.repeat(5 - subject.difficulty);

  return `
    <li class="subj-item" id="subj-${subject.id}">
      <div class="subj-item__header">
        <div class="subj-item__info">
          <span class="subj-item__name">${_escape(subject.name)}</span>
          <span class="subj-item__stars" title="Difficulty: ${subject.difficulty}/5" aria-label="Difficulty ${subject.difficulty} of 5">${stars}</span>
        </div>
        <div class="subj-item__actions">
          <button class="btn btn-secondary btn-edit-subject" data-id="${subject.id}" type="button">Edit</button>
          <button class="btn btn-danger btn-del-subject" data-id="${subject.id}" type="button">Delete</button>
        </div>
      </div>
      ${subject.notes ? `<p class="subj-item__notes">${_escape(subject.notes)}</p>` : ''}

      <!-- Exams for this subject -->
      <div class="subj-exams">
        <div class="subj-exams__header">
          <span class="subj-exams__title">Exams</span>
          <button class="btn btn-secondary btn-add-exam" data-subject-id="${subject.id}" type="button">+ Add Exam</button>
        </div>
        ${subjExams.length > 0 ? `
          <ul class="exam-list" role="list">
            ${subjExams.map(e => `
              <li class="exam-item">
                <span class="exam-item__date">${_fmtDate(e.date)}</span>
                <span class="exam-item__type">${_escape(e.type)}</span>
                <div class="exam-item__actions">
                  <button class="btn btn-danger btn-del-exam" data-id="${e.id}" type="button" aria-label="Delete exam">✕</button>
                </div>
              </li>
            `).join('')}
          </ul>
        ` : `<p class="subj-exams__empty">No exams added yet.</p>`}
      </div>

      <!-- Add Exam inline form (hidden) -->
      <div id="exam-form-${subject.id}" class="exam-form-wrap" hidden>
        <form class="exam-form" data-subject-id="${subject.id}" novalidate>
          <div class="field">
            <label class="field__label field__label--required" for="exam-date-${subject.id}">Exam Date</label>
            <input id="exam-date-${subject.id}" type="date" required />
            <span class="field__error" id="exam-date-error-${subject.id}"></span>
          </div>
          <div class="field">
            <label class="field__label" for="exam-time-${subject.id}">Start Time (optional)</label>
            <input id="exam-time-${subject.id}" type="time" />
          </div>
          <div class="field">
            <label class="field__label field__label--required" for="exam-type-${subject.id}">Exam Type</label>
            <select id="exam-type-${subject.id}" required>
              <option value="midterm">Midterm</option>
              <option value="final" selected>Final</option>
              <option value="quiz">Quiz</option>
              <option value="other">Other</option>
            </select>
          </div>
          <div class="exam-form__actions">
            <button type="submit" class="btn btn-primary">Save Exam</button>
            <button type="button" class="btn btn-secondary btn-cancel-exam" data-subject-id="${subject.id}">Cancel</button>
          </div>
        </form>
      </div>
    </li>
  `;
}

function _bindSubjectForm(uid, subjects, exams) {
  const wrap    = document.getElementById('subject-form-wrap');
  const form    = document.getElementById('subject-form');
  const btnAdd  = document.getElementById('btn-add-subject');
  const btnCancel = document.getElementById('btn-subj-cancel');
  const title   = document.getElementById('subject-form-title');

  btnAdd.addEventListener('click', () => {
    document.getElementById('subj-id').value = '';
    document.getElementById('subj-name').value = '';
    document.getElementById('subj-difficulty').value = '';
    document.getElementById('subj-notes').value = '';
    title.textContent = 'Add Subject';
    wrap.removeAttribute('hidden');
    document.getElementById('subj-name').focus();
  });

  btnCancel.addEventListener('click', () => wrap.setAttribute('hidden', ''));

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const name       = document.getElementById('subj-name').value.trim();
    const difficulty = parseInt(document.getElementById('subj-difficulty').value, 10);
    const notes      = document.getElementById('subj-notes').value.trim();
    const id         = document.getElementById('subj-id').value;

    let valid = true;
    if (!name) {
      document.getElementById('subj-name-error').textContent = 'Name is required.';
      document.getElementById('subj-name').setAttribute('aria-invalid', 'true');
      valid = false;
    }
    if (!difficulty) {
      document.getElementById('subj-difficulty-error').textContent = 'Please select a difficulty.';
      valid = false;
    }
    if (!valid) return;

    const updated = store.getForUser(uid, 'subjects') ?? [];
    if (id) {
      const idx = updated.findIndex(s => s.id === id);
      if (idx !== -1) updated[idx] = { ...updated[idx], name, difficulty, notes };
    } else {
      updated.push({ id: _uuid(), name, difficulty, notes });
    }
    store.setForUser(uid, 'subjects', updated);
    scheduler.rerun(uid);
    wrap.setAttribute('hidden', '');
    render();
  });
}

function _bindSubjectActions(uid) {
  document.querySelectorAll('.btn-edit-subject').forEach(btn => {
    btn.addEventListener('click', () => {
      const id      = btn.dataset.id;
      const subjects = store.getForUser(uid, 'subjects') ?? [];
      const s       = subjects.find(s => s.id === id);
      if (!s) return;
      const wrap = document.getElementById('subject-form-wrap');
      document.getElementById('subj-id').value = s.id;
      document.getElementById('subj-name').value = s.name;
      document.getElementById('subj-difficulty').value = s.difficulty;
      document.getElementById('subj-notes').value = s.notes ?? '';
      document.getElementById('subject-form-title').textContent = 'Edit Subject';
      wrap.removeAttribute('hidden');
      document.getElementById('subj-name').focus();
    });
  });

  document.querySelectorAll('.btn-del-subject').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.id;
      if (!confirm('Delete this subject? All its exams will also be removed.')) return;
      const subjects = (store.getForUser(uid, 'subjects') ?? []).filter(s => s.id !== id);
      const exams    = (store.getForUser(uid, 'exams')    ?? []).filter(e => e.subjectId !== id);
      store.setForUser(uid, 'subjects', subjects);
      store.setForUser(uid, 'exams', exams);
      scheduler.rerun(uid);
      render();
    });
  });
}

function _bindExamActions(uid) {
  // Show exam form
  document.querySelectorAll('.btn-add-exam').forEach(btn => {
    btn.addEventListener('click', () => {
      const sid  = btn.dataset.subjectId;
      const wrap = document.getElementById(`exam-form-${sid}`);
      wrap?.removeAttribute('hidden');
    });
  });

  // Hide exam form
  document.querySelectorAll('.btn-cancel-exam').forEach(btn => {
    btn.addEventListener('click', () => {
      const sid  = btn.dataset.subjectId;
      document.getElementById(`exam-form-${sid}`)?.setAttribute('hidden', '');
    });
  });

  // Submit exam form
  document.querySelectorAll('.exam-form').forEach(form => {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const sid  = form.dataset.subjectId;
      const date = document.getElementById(`exam-date-${sid}`).value;
      const time = document.getElementById(`exam-time-${sid}`).value;
      const type = document.getElementById(`exam-type-${sid}`).value;

      if (!date) {
        document.getElementById(`exam-date-error-${sid}`).textContent = 'Date is required.';
        return;
      }

      const exams = store.getForUser(uid, 'exams') ?? [];
      exams.push({ id: _uuid(), subjectId: sid, date, time: time || null, type });
      store.setForUser(uid, 'exams', exams);
      scheduler.rerun(uid);
      document.getElementById(`exam-form-${sid}`)?.setAttribute('hidden', '');
      render();
    });
  });

  // Delete exam
  document.querySelectorAll('.btn-del-exam').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.id;
      if (!confirm('Delete this exam?')) return;
      const exams = (store.getForUser(uid, 'exams') ?? []).filter(e => e.id !== id);
      store.setForUser(uid, 'exams', exams);
      scheduler.rerun(uid);
      render();
    });
  });
}

function _uuid() {
  return crypto.randomUUID();
}

function _fmtDate(isoStr) {
  if (!isoStr) return '—';
  const d = new Date(isoStr + 'T00:00:00');
  return d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
}

function _escape(str) {
  return String(str ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

function _injectStyles() {
  if (document.getElementById('style-subjects')) return;
  const s = document.createElement('style');
  s.id = 'style-subjects';
  s.textContent = `
    #view-subjects { max-width: 860px; }
    .subj-header { display:flex; align-items:center; justify-content:space-between; margin-bottom:var(--space-6); flex-wrap:wrap; gap:var(--space-3); }
    .subj-header h1 { font-family:var(--font-display); font-style:italic; }
    .subj-form-wrap { background:var(--color-surface); border:1px solid var(--color-border-subtle); border-radius:var(--radius-lg); padding:var(--space-6); margin-bottom:var(--space-6); max-width:520px; }
    .subj-form__title { font-family:var(--font-display); font-style:italic; margin-bottom:var(--space-4); }
    .subj-form__actions { display:flex; gap:var(--space-3); margin-top:var(--space-2); }
    .subj-list { display:flex; flex-direction:column; gap:var(--space-4); }
    .subj-item { background:var(--color-surface); border:1px solid var(--color-border); border-radius:var(--radius-lg); overflow:hidden; transition:border-color 0.15s; }
    .subj-item:hover { border-color:var(--color-border-subtle); }
    .subj-item__header { display:flex; align-items:center; justify-content:space-between; padding:var(--space-4); flex-wrap:wrap; gap:var(--space-3); }
    .subj-item__info { display:flex; align-items:center; gap:var(--space-3); }
    .subj-item__name { font-weight:600; font-size:var(--text-lg); color:var(--color-text); }
    .subj-item__stars { color:#f59e0b; font-size:var(--text-sm); letter-spacing:2px; }
    .subj-item__actions { display:flex; gap:var(--space-2); }
    .subj-item__notes { font-size:var(--text-sm); color:var(--color-text-muted); padding:0 var(--space-4) var(--space-3); margin:0; font-style:italic; }
    .subj-exams { border-top:1px solid var(--color-border); padding:var(--space-4); background:var(--color-surface-raised); }
    .subj-exams__header { display:flex; align-items:center; justify-content:space-between; margin-bottom:var(--space-3); }
    .subj-exams__title { font-weight:700; font-size:var(--text-xs); color:var(--color-text-faint); text-transform:uppercase; letter-spacing:.08em; }
    .subj-exams__empty { font-size:var(--text-sm); color:var(--color-text-faint); font-style:italic; }
    .exam-list { display:flex; flex-direction:column; gap:var(--space-2); }
    .exam-item { display:flex; align-items:center; gap:var(--space-3); background:var(--color-surface); border:1px solid var(--color-border); border-radius:var(--radius-md); padding:var(--space-2) var(--space-3); flex-wrap:wrap; }
    .exam-item__date { font-size:var(--text-sm); font-weight:500; flex:1; color:var(--color-text); }
    .exam-item__type { font-size:var(--text-xs); color:var(--color-text-muted); text-transform:capitalize; }
    .exam-item__actions { margin-left:auto; }
    .exam-form-wrap { border-top:1px solid var(--color-border); padding:var(--space-4); background:var(--color-surface); }
    .exam-form { max-width:400px; }
    .exam-form__actions { display:flex; gap:var(--space-3); margin-top:var(--space-2); }
  `;
  document.head.appendChild(s);
}
