# Design Document

## Overview

The Student Record Management Web Application is a fully client-side, single-page application (SPA) delivered as a small set of static files: one HTML file, one CSS file, and one JavaScript file (optionally split into ES modules). There is no server, build tool, or package manager — the files open directly in a browser. All persistence uses `localStorage` (structured JSON) and the Web Notifications API. Navigation between views is handled by showing and hiding `<section>` elements rather than loading new pages.

### Key Decisions

| Decision | Choice | Rationale |
|---|---|---|
| Persistence | `localStorage` (JSON) | Zero-dependency, synchronous, adequate for a single-user client app |
| Password hashing | `SubtleCrypto.digest('SHA-256', …)` | Native browser API, no library needed |
| Session token | Random UUID stored in `sessionStorage` | Tab-scoped; cleared automatically on tab close |
| Routing | Hash-based (`#dashboard`, `#schedule`, …) | No server required, fully bookmarkable |
| Charts | CSS custom properties + inline SVG | No external library; meets Requirement 11.1 |
| File storage | Base64 blob in `localStorage` | Avoids IndexedDB complexity for the declared size limits |
| Study session slot size | 30-minute blocks | Fine enough for realistic scheduling; keeps Scheduler simple |

---

## Architecture

```mermaid
flowchart TD
    subgraph Browser
        HTML[index.html\nSingle HTML shell]
        CSS[styles.css\nDesign tokens + layouts]
        JS[app.js\nModule entry point]

        subgraph Modules
            Auth[auth.js\nRegistration / login / session]
            Store[store.js\nLocalStorage read/write helpers]
            Router[router.js\nHash-based navigation]
            Scheduler[scheduler.js\nUrgency score + slot allocation]
            Notifier[notifier.js\nWeb Notifications + in-app toasts]
            Streak[streak.js\nStreak evaluation + badges]
            Repo[repository.js\nDocument CRUD + Base64]
            UI[ui/*.js\nPer-view render functions]
        end
    end

    HTML --> JS
    JS --> Auth
    JS --> Router
    Router --> UI
    UI --> Store
    UI --> Scheduler
    UI --> Notifier
    UI --> Streak
    UI --> Repo
    Auth --> Store
    Scheduler --> Store
    Streak --> Store
    Repo --> Store
```

The application boots in `app.js`, which checks for a valid session token and routes to either the login view or the last active view. Every user action calls a module function, which mutates `localStorage` via `store.js`, then triggers a re-render of the affected view.

---

## Components and Interfaces

### 1. `store.js` — Persistence Layer

Wraps all `localStorage` reads and writes. All data is stored under a namespaced key structure:

```
srm:users          → { [username]: { passwordHash, createdAt } }
srm:profile:{uid}  → { calendar, timetable[], dailySchedule[], studyWindow, maxDailyHours }
srm:subjects:{uid} → Subject[]
srm:schedule:{uid} → GeneratedSchedule
srm:events:{uid}   → CalendarEvent[]
srm:docs:{uid}     → DocumentMeta[]  (file blob stored separately as srm:blob:{uid}:{docId})
srm:streak:{uid}   → { current, longest, lastCompletedDate, badges[] }
srm:settings:{uid} → { notificationLeadDays, … }
```

Key functions:

```js
store.get(key)                // JSON.parse(localStorage.getItem(key)) ?? null
store.set(key, value)         // localStorage.setItem(key, JSON.stringify(value))
store.remove(key)             // localStorage.removeItem(key)
store.getForUser(uid, domain) // store.get(`srm:${domain}:${uid}`)
store.setForUser(uid, domain, value)
```

### 2. `auth.js` — Authentication

```js
async register(username, password) → { ok, error }
async login(username, password)    → { ok, uid, error }
logout()                           → void
currentUser()                      → { uid, username } | null
```

Password flow: `TextEncoder → ArrayBuffer → SubtleCrypto.digest('SHA-256') → hex string`. The hex is stored; on login the same digest is computed and compared.

Session token: `crypto.randomUUID()` stored in `sessionStorage` as `srm:session` alongside the `uid`.

### 3. `router.js` — Navigation

Listens to `hashchange` and `DOMContentLoaded`. Maps hash fragments to view render functions. Redirects unauthenticated requests to `#login`.

```js
router.register('#dashboard',  views.dashboard)
router.register('#schedule',   views.schedule)
router.register('#calendar',   views.calendar)
router.register('#progress',   views.progress)
router.register('#subjects',   views.subjects)
router.register('#repository', views.repository)
router.register('#settings',   views.settings)
router.register('#profile',    views.profile)
```

### 4. `scheduler.js` — Study Schedule Generator

**Urgency Score formula:**

```
urgency(subject) =
  (difficulty / 5) * 0.4
  + clamp((30 - daysUntilExam) / 30, 0, 1) * 0.6
```

A higher score (max 1.0) means more slots allocated that day. Scores are recomputed each time the Scheduler runs.

**Slot allocation algorithm:**

1. For each day D from today to the last exam date:
   a. Build a list of occupied intervals: class timetable entries for D's weekday + any daily schedule entries for D.
   b. Enumerate free 30-minute blocks within `[studyWindow.start, studyWindow.end]`.
   c. Cap free blocks at `maxDailyHours * 2` blocks.
   d. Rank subjects by urgency score (descending); distribute blocks round-robin until capacity is filled.
2. Output: `GeneratedSchedule` — a map of `dateString → StudySession[]`.

**Rescheduling missed sessions (Requirement 5.3):**

On each app load, `scheduler.detectMissed(uid)` scans past sessions not marked complete. For each missed session it calls `scheduler.findNextFreeSlot(uid, subject, fromDate)` and inserts a new session flagged `{ rescheduled: true }`.

```js
scheduler.run(uid)                          → GeneratedSchedule
scheduler.detectMissed(uid)                 → void  (mutates store)
scheduler.findNextFreeSlot(uid, subjectId, fromDate) → { date, startTime } | null
scheduler.rerun(uid)                        → void  (run + detectMissed + re-render)
```

### 5. `notifier.js` — Notifications

Runs a `setInterval` every 60 seconds while the app is open.

```js
notifier.init(uid)           // start polling loop, request permission if needed
notifier.checkUpcoming(uid)  // compare today's events against lead-time settings
notifier.toast(message, durationMs)  // transient in-app toast
notifier.banner(items)       // persistent dashboard banner
notifier.requestPermission() // wraps Notification.requestPermission()
```

Exam/deadline check: events within `settings.notificationLeadDays` days → banner + (if permission granted) `new Notification(…)`.

Study session check: sessions starting within 15 minutes → toast.

### 6. `streak.js` — Habit Tracking

Called at midnight boundary (detected via `setInterval` comparing stored `lastCompletedDate` to `new Date()`) and whenever a session is marked complete.

```js
streak.evaluate(uid)   // check if all today's sessions are done; increment or reset
streak.getState(uid)   // { current, longest, badges }
streak.checkBadges(uid) // award 7/14/30/60-day badges if threshold crossed
```

Motivational messages are drawn from a static array of 30 strings, indexed by `current % 30`.

### 7. `repository.js` — Document Store

```js
repo.upload(uid, file)              → Promise<{ ok, error }>  (reads File via FileReader)
repo.list(uid, { sort, filter })    → DocumentMeta[]
repo.search(uid, term)              → DocumentMeta[]
repo.download(uid, docId)           → void  (creates <a download> and clicks it)
repo.delete(uid, docId)             → void
repo.addTag(uid, docId, tag)        → void
repo.removeTag(uid, docId, tag)     → void
repo.storageUsed(uid)               → number  (bytes)
```

Each `DocumentMeta` object:
```js
{
  id, fileName, uploadDate, fileSize, category,
  tags: string[],
  mimeType
}
```
The raw Base64 blob is stored separately under `srm:blob:{uid}:{docId}` to keep the metadata list scannable.

Size enforcement: before writing, `repo.storageUsed(uid) + newFileSize` is checked against 50 MB; individual file is checked against 5 MB.

---

## Data Models

```js
// Subject
{
  id: string,            // UUID
  name: string,
  difficulty: 1|2|3|4|5,
  notes: string,
  exams: Exam[]
}

// Exam
{
  id: string,
  subjectId: string,
  date: "YYYY-MM-DD",
  startTime: "HH:MM",
  type: "midterm"|"final"|"quiz"|"other"
}

// StudySession
{
  id: string,
  subjectId: string,
  date: "YYYY-MM-DD",
  startTime: "HH:MM",
  endTime: "HH:MM",
  status: "planned"|"completed"|"missed"|"rescheduled",
  completedAt: string|null,
  originalSessionId: string|null   // set when rescheduled
}

// CalendarEvent
{
  id: string,
  title: string,
  date: "YYYY-MM-DD",
  time: "HH:MM"|null,
  type: "exam"|"deadline"|"custom",
  notes: string,
  linkedExamId: string|null
}

// DocumentMeta
{
  id: string,
  fileName: string,
  uploadDate: string,
  fileSize: number,
  category: "certificate"|"transcript"|"assignment"|"other",
  tags: string[],
  mimeType: string
}

// StreakState
{
  current: number,
  longest: number,
  lastCompletedDate: "YYYY-MM-DD"|null,
  badges: ("7day"|"14day"|"30day"|"60day")[]
}

// UserSettings
{
  notificationLeadDays: 1|3|7,
  maxDailyStudyHours: number,
  studyWindow: { start: "HH:MM", end: "HH:MM" }
}
```

---

## UI Views

| View | Hash | Primary content |
|---|---|---|
| Login / Register | `#login` | Two-tab form; validation inline |
| Dashboard | `#dashboard` | Streak widget, urgent-exam banner, today's sessions, upcoming events |
| Schedule | `#schedule` | Day-by-day session list; mark-complete toggle; week navigation |
| Calendar | `#calendar` | CSS grid monthly calendar + 30-day list sidebar; date detail panel |
| Progress | `#progress` | Week selector; per-day bar; per-subject ring charts (pure CSS/SVG) |
| Subjects | `#subjects` | Subject cards with exam list; add/edit/delete forms |
| Profile Setup | `#profile` | Calendar dates, timetable table, daily commitments, study window |
| Repository | `#repository` | Upload dropzone; searchable/sortable document table; tag editor |
| Settings | `#settings` | Notification lead time; max daily hours; theme toggle |

### CSS Ring Chart (Requirement 6.3)

Built with two concentric `<circle>` elements in an inline `<svg>`. Completion percentage drives `stroke-dasharray` via a CSS custom property set by JavaScript — no canvas or charting library needed.

```html
<svg viewBox="0 0 36 36" class="ring-chart">
  <circle class="ring-bg" cx="18" cy="18" r="15.9"/>
  <circle class="ring-fill" cx="18" cy="18" r="15.9"
          style="--pct: 72"/>  <!-- JS sets this -->
</svg>
```

```css
.ring-fill {
  stroke-dasharray: calc(var(--pct) * 1px) 100px;
}
```

---

## File Structure

```
index.html
styles.css
js/
  app.js          ← entry; boots auth check + router
  store.js
  auth.js
  router.js
  scheduler.js
  notifier.js
  streak.js
  repository.js
  ui/
    dashboard.js
    schedule.js
    calendar.js
    progress.js
    subjects.js
    profile.js
    repository.js
    settings.js
    login.js
```

All JS files are loaded as `<script type="module">` from `index.html`. No transpilation or bundling required.

---

## Error Handling

| Scenario | Handling |
|---|---|
| `localStorage` quota exceeded (documents) | `repo.upload` catches `QuotaExceededError`; shows user-facing error toast |
| `SubtleCrypto` unavailable (non-HTTPS) | `auth.js` falls back to a simple iterative hash and warns the user |
| Web Notifications denied | `notifier.js` falls back to in-app banners only; no retry prompt |
| Scheduler finds no free slots | Scheduler surfaces a warning message; no session is created for that day |
| Invalid/corrupt `localStorage` data | `store.get` wraps `JSON.parse` in try/catch; returns `null` on failure; app treats null as empty state |
| File read error (FileReader) | `repo.upload` rejects with a user-visible error message |

---

## Testing Strategy

Because the entire application is pure HTML/CSS/vanilla JS with no build pipeline, automated unit tests are run directly in the browser or via a lightweight test harness (e.g., a hand-rolled `assert` module loaded alongside the app in a test HTML page). Integration behavior is verified manually using a documented test script.

| Layer | Approach |
|---|---|
| `store.js` | Unit: set/get/remove round-trips; namespace isolation between users |
| `auth.js` | Unit: register duplicate username, short password, correct hash comparison |
| `scheduler.js` | Unit: urgency formula edge cases; slot allocation respects busy intervals; missed-session detection; rescheduling finds next slot |
| `streak.js` | Unit: increment on full completion; reset on missed day; badge threshold crossing |
| `repository.js` | Unit: file size enforcement; search case-insensitivity; sort ordering |
| `notifier.js` | Unit: `checkUpcoming` returns correct items for given lead-time settings |
| UI views | Manual: responsive layout at 320 px, 768 px, 1440 px; keyboard navigation; empty states |
| Accessibility | Lighthouse audit run against `index.html` served over `localhost` |

---

## Correctness Properties

### Property 1: Scheduler never places sessions in occupied slots

**Universal statement:** For every generated Study Session S with date D and time range [start, end], there exists no Class Timetable entry or Daily Schedule entry for the same user on date D whose time range overlaps [start, end].

**Validates: Requirements 4.3, 2.4, 2.5**

### Property 2: Urgency Score ordering is consistent with allocation

**Universal statement:** For any two subjects A and B on the same day, if `urgency(A) > urgency(B)` and both have remaining exam coverage, A receives at least as many Study Sessions as B in that day's allocation.

**Validates: Requirements 4.2, 4.4**

### Property 3: Missed-session rescheduling always targets a future free slot

**Universal statement:** Every rescheduled Study Session has a date strictly after the date of the original missed session, and its time slot does not overlap any existing session, class, or commitment.

**Validates: Requirements 5.3, 5.4**

### Property 4: Streak counter is monotonically correct

**Universal statement:** The streak counter after evaluating day D equals the streak counter before D plus one if and only if all Study Sessions planned for D were completed before midnight on D; otherwise it equals zero.

**Validates: Requirements 10.1, 10.2**

### Property 5: Document storage never exceeds declared limits

**Universal statement:** After any sequence of upload and delete operations, the total size of all documents in the repository never exceeds 50 MB, and no individual document exceeds 5 MB.

**Validates: Requirements 9.1, 9.2**
