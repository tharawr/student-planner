# Implementation Plan: Student Record Management Web Application

## Overview

This plan builds the application in seventeen groups, working from the static scaffold inward through persistence, auth, routing, each feature module, and finishing with accessibility polish and cross-browser verification. Four checkpoints mark integration boundaries where the app should be runnable end-to-end before the next group begins. All implementation is vanilla HTML, CSS, and ES-module JavaScript — no build tools.

## Tasks

- [x] 1. Project scaffold and static file setup
  - [x] 1.1. Create `index.html` with the full page shell: `<head>` with meta viewport, charset, title, CSS link, and a `<main id="app">` mount point; include all `<script type="module">` tags for every JS module
    _Requirements: 11.1_
  - [x] 1.2. Create `styles.css` with CSS custom properties (design tokens: colours, spacing, radii, font sizes), a CSS reset, and base typographic styles; define light-mode palette meeting 4.5:1 contrast ratio
    _Requirements: 11.3_
  - [x] 1.3. Add CSS layout classes for the sidebar navigation shell and the `<section>` view containers; apply `display:none` / `display:block` toggle pattern used by the router
    _Requirements: 11.1, 11.2_
  - [x] 1.4. Add CSS media queries for breakpoints 320 px, 768 px, and 1280 px so that the sidebar collapses to a bottom tab bar on mobile and the content area spans full width
    _Requirements: 11.2_
  - [x] 1.5. Add visible `:focus-visible` outlines to all interactive elements and verify keyboard tab order on the shell
    _Requirements: 11.4_

- [x] 2. Persistence layer (`store.js`)
  - [x] 2.1. Implement `store.get(key)` and `store.set(key, value)` wrapping `localStorage` with `JSON.parse` / `JSON.stringify`; wrap in try/catch returning `null` on parse failure
    _Requirements: 1.1, 2.1_
  - [x] 2.2. Implement `store.remove(key)`, `store.getForUser(uid, domain)`, and `store.setForUser(uid, domain, value)` using the `srm:{domain}:{uid}` namespace convention
    _Requirements: 1.1_
  - [x] 2.3. Write browser unit tests for round-trip fidelity, namespace isolation between two different UIDs, and null-return on corrupt JSON
    _Requirements: 1.1_

- [x] 3. Authentication (`auth.js`)
  - [x] 3.1. Implement `register(username, password)`: validate username uniqueness against `srm:users`, enforce minimum 8-character password, hash with `SubtleCrypto.digest('SHA-256')`, store hex hash, return `{ ok, error }`
    _Requirements: 1.1, 1.2, 1.3_
  - [x] 3.2. Implement `login(username, password)`: compute SHA-256 of supplied password, compare to stored hash, on match write `crypto.randomUUID()` session token and uid to `sessionStorage` as `srm:session`, return `{ ok, uid, error }`
    _Requirements: 1.4, 1.5_
  - [x] 3.3. Implement `logout()`: clear `srm:session` from `sessionStorage` and redirect to `#login`
    _Requirements: 1.6_
  - [x] 3.4. Implement `currentUser()`: read `sessionStorage` and return `{ uid, username }` or `null`
    _Requirements: 1.4_
  - [x] 3.5. Add `SubtleCrypto` availability check; fall back to a djb2 iterative hash with an in-app warning banner when running over plain `http://`
    _Requirements: 1.1_
  - [x] 3.6. Write unit tests: duplicate username rejection, short-password rejection, correct hash comparison, session token presence after login, null return after logout
    _Requirements: 1.1, 1.2, 1.3, 1.5_

- [x] 4. Router (`router.js`)
  - [x] 4.1. Implement `router.register(hash, renderFn)` and a `hashchange` + `DOMContentLoaded` listener that calls the matching render function; redirect any unauthenticated hash to `#login`
    _Requirements: 1.4, 1.6_
  - [x] 4.2. Register all eight application hashes: `#login`, `#dashboard`, `#schedule`, `#calendar`, `#progress`, `#subjects`, `#profile`, `#repository`, `#settings`
    _Requirements: 11.1_
  - [ ] 4.3. Implement the sidebar nav links and active-state highlighting that updates on each route change
    _Requirements: 11.2_

- [ ] 5. Login and Register view (`ui/login.js`)
  - [ ] 5.1. Render a two-tab card (Login / Register); Login tab has username + password fields and a submit button; Register tab adds a confirm-password field; add ARIA `role="tablist"` and `role="tab"` attributes
    _Requirements: 1.1, 1.3, 11.3_
  - [ ] 5.2. Wire Register form submit to `auth.register`; display inline field-level errors for duplicate username and short password without a page reload
    _Requirements: 1.2, 1.3_
  - [ ] 5.3. Wire Login form submit to `auth.login`; display generic "Invalid username or password" on failure; redirect to `#dashboard` on success
    _Requirements: 1.4, 1.5_
  - [ ] 5.4. Add `aria-invalid` on fields with errors and `role="status"` on the error message container
    _Requirements: 11.3, 11.4_

- [ ] 6. Academic Profile Setup (`ui/profile.js`)
  - [ ] 6.1. Render a three-section profile page: Academic Calendar (semester start/end + holiday ranges), Class Timetable (table of entries), Daily Schedule (recurring/one-off commitments), and a Study Window picker (start time, end time, max daily hours)
    _Requirements: 2.1, 2.2, 2.4, 2.5_
  - [ ] 6.2. Implement the timetable add-entry form with overlap detection: on submit compare new entry's day + time range against all stored timetable entries for that day; show conflict warning and block save on overlap
    _Requirements: 2.2, 2.3_
  - [ ] 6.3. Implement edit and delete controls for every profile section; on any save or delete call `scheduler.rerun(uid)` to regenerate the schedule
    _Requirements: 2.6_
  - [ ] 6.4. Persist all profile data with `store.setForUser(uid, 'profile', …)` and reload form state from store on view render
    _Requirements: 2.1, 2.4, 2.5_
  - [ ] 6.5. Show empty-state guidance messages when timetable or daily schedule lists are empty
    _Requirements: 11.5_

- [ ] 7. Subject and Exam Management (`ui/subjects.js`)
  - [ ] 7.1. Render a subject list as cards; each card shows name, difficulty (1–5 stars), notes snippet, and an inline exam list
    _Requirements: 3.1, 3.3_
  - [ ] 7.2. Implement Add Subject form: name (required), difficulty rating (1–5 star selector), notes (optional); save to `srm:subjects:{uid}` and trigger `scheduler.rerun`
    _Requirements: 3.1, 3.4_
  - [ ] 7.3. Implement Add Exam form per subject: exam date, start time, type dropdown (midterm/final/quiz/other); allow multiple exams per subject; save and trigger `scheduler.rerun`
    _Requirements: 3.2, 3.3, 3.4_
  - [ ] 7.4. Implement Edit and Delete for both subjects and exams; on delete confirm with a dialog; trigger `scheduler.rerun` on any change
    _Requirements: 3.4_
  - [ ] 7.5. Show empty-state message when no subjects have been added yet
    _Requirements: 11.5_

- [ ] 8. Scheduler engine (`scheduler.js`)
  - [ ] 8.1. Implement `scheduler.run(uid)`: load profile + subjects from store; for each day from today to last exam date build occupied intervals, enumerate free 30-minute blocks within study window, cap at `maxDailyHours * 2` blocks, rank subjects by urgency score, distribute blocks round-robin; write `GeneratedSchedule` to `srm:schedule:{uid}`
    _Requirements: 4.1, 4.3, 4.5, 4.6_
  - [ ] 8.2. Implement the urgency score formula: `(difficulty/5)*0.4 + clamp((30-daysUntilExam)/30,0,1)*0.6`; ensure subjects with an exam within 7 days get at least one slot in that 7-day window
    _Requirements: 4.2, 4.4_
  - [ ] 8.3. Implement `scheduler.detectMissed(uid)`: scan all past sessions with status `planned`; mark them `missed`; for each call `scheduler.findNextFreeSlot` and insert a new session with `status:"rescheduled"` and `originalSessionId` set
    _Requirements: 5.2, 5.3_
  - [ ] 8.4. Implement `scheduler.findNextFreeSlot(uid, subjectId, fromDate)`: scan days forward from `fromDate`; return first free 30-minute block not occupied by any session, class, or commitment; return `null` if none found within 60 days
    _Requirements: 5.3_
  - [ ] 8.5. Implement `scheduler.rerun(uid)`: call `run` then `detectMissed` then dispatch a custom DOM event `scheduler:updated` so active views can re-render
    _Requirements: 2.6, 3.4_
  - [ ] 8.6. Write unit tests: urgency score for boundary inputs (daysUntilExam=0, =30, >30); slot allocation excludes an occupied interval; `detectMissed` marks correct sessions; `findNextFreeSlot` skips occupied days
    _Requirements: 4.2, 4.3, 5.2, 5.3_

- [ ] 9. Schedule view (`ui/schedule.js`)
  - [ ] 9.1. Render a week-at-a-time view: for each day of the current week show a list of `StudySession` cards ordered by start time; include prev/next week navigation buttons
    _Requirements: 4.6_
  - [ ] 9.2. Each session card shows subject name, time range, status badge (planned/completed/missed/rescheduled), and a "Mark Complete" toggle button
    _Requirements: 5.1, 5.4_
  - [ ] 9.3. Wire "Mark Complete": call `sessions.complete(uid, sessionId)` to set `status:"completed"` and `completedAt` timestamp, save to store, call `streak.evaluate(uid)`, then re-render the card
    _Requirements: 5.1, 5.5_
  - [ ] 9.4. Style rescheduled sessions with a distinct left-border colour and a "Rescheduled" label to distinguish them from originally planned sessions
    _Requirements: 5.4_
  - [ ] 9.5. Show an empty-state message when no sessions are scheduled for the viewed week
    _Requirements: 11.5_

- [ ] 10. Weekly Progress view (`ui/progress.js`)
  - [ ] 10.1. Render a week selector (prev/next buttons + current week label); for each day of the selected week show three counts: planned, completed, missed
    _Requirements: 6.1, 6.4_
  - [ ] 10.2. Below the daily breakdown, render one ring chart per subject showing that subject's completion percentage for the week; compute as `completedCount / plannedCount * 100` (default 0 when no sessions planned)
    _Requirements: 6.2, 6.3_
  - [ ] 10.3. Implement the SVG ring chart component: two concentric `<circle>` elements; JS sets `--pct` custom property; CSS drives `stroke-dasharray`; include an accessible `<title>` inside each SVG
    _Requirements: 6.3, 11.3_
  - [ ] 10.4. When viewing a past week, read completion data from the stored `GeneratedSchedule`; show a "No data" empty state for weeks before account creation
    _Requirements: 6.4, 11.5_

- [ ] 11. Event Calendar (`ui/calendar.js`)
  - [ ] 11.1. Render a CSS-grid monthly calendar (7 columns, 5–6 rows); each date cell shows colour-coded event dots for exams, deadlines, and custom events; include prev/next month navigation
    _Requirements: 7.1_
  - [ ] 11.2. Render a 30-day upcoming list sidebar sorted chronologically alongside the monthly grid; show event title, type badge, and date/time
    _Requirements: 7.3_
  - [ ] 11.3. On date cell click, show a slide-in detail panel listing all events for that date with Add, Edit, Delete controls
    _Requirements: 7.4_
  - [ ] 11.4. Implement Add Event form: title (required), date, optional time, type (exam/deadline/custom), notes; save to `srm:events:{uid}` and re-render calendar
    _Requirements: 7.2_
  - [ ] 11.5. Implement Edit and Delete for calendar events; when editing or deleting an event whose `linkedExamId` is set, propagate the change to the matching exam in `srm:subjects:{uid}` and call `scheduler.rerun`
    _Requirements: 7.5_

- [ ] 12. Notifications and Reminders (`notifier.js`)
  - [ ] 12.1. Implement `notifier.init(uid)`: start a 60-second `setInterval` that calls `notifier.checkUpcoming(uid)` on each tick; on first Dashboard load call `notifier.requestPermission()` if permission is `"default"`
    _Requirements: 8.2, 8.5_
  - [ ] 12.2. Implement `notifier.checkUpcoming(uid)`: read events and settings; collect events within lead-time days; call `notifier.banner(items)` for exam/deadline events; call `notifier.toast(…)` for Study Sessions starting within 15 minutes
    _Requirements: 8.1, 8.2_
  - [ ] 12.3. Implement `notifier.banner(items)`: render a persistent yellow banner at the top of the Dashboard listing approaching exams and deadlines; include a dismiss button that hides it for the current session
    _Requirements: 8.1_
  - [ ] 12.4. Implement `notifier.toast(message, durationMs)`: append a toast element to a fixed `#toast-container` div; auto-remove after `durationMs` (default 4000 ms); stack multiple toasts vertically
    _Requirements: 8.2_
  - [ ] 12.5. WHERE Web Notifications API is available and permission is `"granted"`, fire `new Notification(title, { body, icon })` in addition to the in-app banner/toast
    _Requirements: 8.3_
  - [ ] 12.6. Implement the Settings page notification lead-time control (radio group: 1 day / 3 days / 1 week); save to `srm:settings:{uid}` and reload on `notifier.init`
    _Requirements: 8.4_

- [ ] 13. Certificate and Document Repository (`repository.js` + `ui/repository.js`)
  - [ ] 13.1. Implement `repo.upload(uid, file)`: check individual file ≤ 5 MB and total used + new ≤ 50 MB; read file with `FileReader.readAsDataURL`; store Base64 blob under `srm:blob:{uid}:{docId}`; append `DocumentMeta` to `srm:docs:{uid}`; return `{ ok, error }`
    _Requirements: 9.1, 9.2_
  - [ ] 13.2. Implement `repo.storageUsed(uid)`: sum `fileSize` from all `DocumentMeta` entries
    _Requirements: 9.2_
  - [ ] 13.3. Implement `repo.download(uid, docId)`: retrieve Base64 blob; create a temporary `<a href="…" download="fileName">` and programmatically click it; revoke the object URL after use
    _Requirements: 9.5_
  - [ ] 13.4. Implement `repo.delete(uid, docId)`: remove the blob key and the matching `DocumentMeta` entry after a confirmation dialog
    _Requirements: 9.6_
  - [ ] 13.5. Implement `repo.addTag`, `repo.removeTag`, and tag persistence in `DocumentMeta`
    _Requirements: 9.3_
  - [ ] 13.6. Implement `repo.search(uid, term)`: case-insensitive substring match against `fileName`, `category`, and each element of `tags`
    _Requirements: 9.4_
  - [ ] 13.7. Implement `repo.list(uid, { sort })`: support sort keys `uploadDate-desc`, `uploadDate-asc`, `fileName-asc`, `fileName-desc`, `fileSize-desc`, `fileSize-asc`
    _Requirements: 9.7_
  - [ ] 13.8. Render the Repository view: drag-and-drop upload zone (also accepts `<input type="file">`); search bar; sort dropdown; document table with columns for name, category, size, date, tags, and action buttons (download, edit tags, delete)
    _Requirements: 9.1, 9.3, 9.4, 9.5, 9.6, 9.7_
  - [ ] 13.9. Write unit tests: 5 MB limit rejection; 50 MB total limit rejection; search returns correct subset; sort ordering for all six sort modes
    _Requirements: 9.2, 9.4, 9.7_

- [ ] 14. Streak and Habit Reinforcement (`streak.js`)
  - [ ] 14.1. Implement `streak.evaluate(uid)`: compare `lastCompletedDate` to today; increment `current` and update `longest` when all today's sessions are completed; reset `current` to 0 when the previous day's sessions were not fully completed; persist to `srm:streak:{uid}`
    _Requirements: 10.1, 10.2_
  - [ ] 14.2. Implement `streak.checkBadges(uid)`: after each `evaluate`, if `current` crosses 7, 14, 30, or 60 and the badge is not already in `badges[]`, add it and display a congratulatory modal
    _Requirements: 10.4_
  - [ ] 14.3. Render the streak widget on the Dashboard: large current-streak number, flame icon, "Best: N days" sub-label; show the motivational message string indexed by `current % 30`
    _Requirements: 10.3, 10.5_
  - [ ] 14.4. Wire `streak.evaluate` to the "Mark Complete" action in the Schedule view so the streak widget updates immediately without a page reload
    _Requirements: 10.1_
  - [ ] 14.5. Write unit tests: increment on full-day completion; reset when previous day incomplete; badge awarded exactly once at each threshold; motivational message rotates correctly
    _Requirements: 10.1, 10.2, 10.4_

- [ ] 15. Dashboard view (`ui/dashboard.js`)
  - [ ] 15.1. Render the Dashboard with five sections: notification banner, streak widget, today's study sessions list, upcoming events (next 7 days), and subjects with exams within 7 days highlighted
    _Requirements: 3.5, 8.1, 10.3_
  - [ ] 15.2. Highlight subjects whose next exam is within 7 days using a distinct accent colour and an "Upcoming Exam" badge
    _Requirements: 3.5_
  - [ ] 15.3. On Dashboard render, call `scheduler.detectMissed(uid)` to ensure missed sessions are rescheduled before displaying today's sessions
    _Requirements: 5.2, 5.3_
  - [ ] 15.4. Show empty-state cards with descriptive guidance for each section when no data is available
    _Requirements: 11.5_

- [ ] 16. Accessibility and responsive polish
  - [ ] 16.1. Audit every view for semantic HTML: use `<nav>`, `<main>`, `<section>`, `<article>`, `<header>`, `<footer>`, `<button>`, `<form>`, `<label>` correctly; replace any `<div>` used as a button with `<button>`
    _Requirements: 11.3_
  - [ ] 16.2. Add `aria-label` or `aria-labelledby` to all landmark regions, icon-only buttons, and SVG charts; add `role="status"` to toast container for screen reader announcements
    _Requirements: 11.3_
  - [ ] 16.3. Verify colour contrast for all text and interactive elements at all breakpoints using the browser DevTools contrast checker; fix any pair below 4.5:1
    _Requirements: 11.3_
  - [ ] 16.4. Test keyboard-only navigation through all eight views: tab order is logical, all modals trap focus, Escape closes modals and panels
    _Requirements: 11.4_
  - [ ] 16.5. Test responsive layout at 320 px, 768 px, 1024 px, and 1440 px viewport widths; verify no horizontal overflow and all primary actions remain reachable
    _Requirements: 11.2_

- [ ] 17. Cross-browser verification and final integration testing
  - [ ] 17.1. Open `index.html` via a local HTTP server in Chrome, Firefox, Edge, and Safari; verify all modules load without console errors
    _Requirements: 11.1_
  - [ ] 17.2. Execute the manual integration test script covering the full happy path: register → login → profile setup → add subjects with exams → verify schedule generated → mark sessions complete → check streak → add calendar events → verify notifications → upload and download a document → delete document → logout → login again and verify data persists
    _Requirements: 1.1, 2.1, 3.1, 4.1, 5.1, 6.1, 7.1, 8.1, 9.1, 10.1_
  - [ ] 17.3. Run all browser unit tests (auth, store, scheduler, streak, repository) and confirm all assertions pass
    _Requirements: 1.1, 4.2, 4.3, 5.2, 5.3, 9.2, 9.4, 9.7, 10.1, 10.2_
  - [ ] 17.4. Run a Lighthouse accessibility audit on `index.html` served over localhost; resolve any issues keeping the score below 90
    _Requirements: 11.3_

## Notes

- All JS files use `<script type="module">` — no bundler or transpiler is needed.
- `localStorage` has a typical 5–10 MB quota per origin; the 50 MB document repository limit is enforced in code but may hit the browser quota first on some browsers. Consider warning users when total usage exceeds 4 MB.
- The Scheduler treats 30-minute blocks as the atomic unit. Sessions shorter than 30 minutes are not supported.
- The `SubtleCrypto` API requires a secure context (`https://` or `localhost`). Opening `index.html` as a `file://` URL will trigger the djb2 fallback.
- Checkpoints in the task list (`Checkpoint —`) are prose annotations only; they do not appear in the dependency graph.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.2", "1.3", "1.4", "1.5"] },
    { "id": 1, "tasks": ["2.1", "2.2", "2.3"] },
    { "id": 2, "tasks": ["3.1", "3.2", "3.3", "3.4", "3.5", "3.6", "4.1", "4.2", "4.3"] },
    { "id": 3, "tasks": ["5.1", "5.2", "5.3", "5.4"] },
    { "id": 4, "tasks": ["6.1", "6.2", "6.3", "6.4", "6.5", "7.1", "7.2", "7.3", "7.4", "7.5"] },
    { "id": 5, "tasks": ["8.1", "8.2", "8.3", "8.4", "8.5", "8.6"] },
    { "id": 6, "tasks": ["9.1", "9.2", "9.3", "9.4", "9.5", "10.1", "10.2", "10.3", "10.4", "11.1", "11.2", "11.3", "11.4", "11.5"] },
    { "id": 7, "tasks": ["12.1", "12.2", "12.3", "12.4", "12.5", "12.6", "13.1", "13.2", "13.3", "13.4", "13.5", "13.6", "13.7", "13.8", "13.9", "14.1", "14.2", "14.3", "14.4", "14.5"] },
    { "id": 8, "tasks": ["15.1", "15.2", "15.3", "15.4"] },
    { "id": 9, "tasks": ["16.1", "16.2", "16.3", "16.4", "16.5"] },
    { "id": 10, "tasks": ["17.1", "17.2", "17.3", "17.4"] }
  ]
}
```
