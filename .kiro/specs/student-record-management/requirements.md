# Requirements Document

## Introduction

This document defines the requirements for a **Student Record Management Web Application** — a single-page, responsive tool built with HTML, CSS, and vanilla JavaScript. The application consolidates study planning, event tracking, and document storage into one place. After registering and logging in securely, students configure their academic context (calendar, timetable, free hours, subject difficulty, exam dates) and receive a personalized, adaptive day-by-day study schedule. The system tracks completion, reschedules missed sessions, sends advance reminders, maintains a certificate repository, and reinforces daily habits through a streak system — all without a backend server, using browser-local storage for persistence.

---

## Glossary

| Term | Definition |
|---|---|
| **System** | The Student Record Management Web Application |
| **Student** | A registered user of the System |
| **Academic Calendar** | The set of semester start/end dates, holidays, and breaks entered by the Student |
| **Class Timetable** | The Student's fixed weekly class schedule (subject, day, time, duration) |
| **Daily Schedule** | Non-class commitments (part-time work, sports, etc.) entered by the Student |
| **Study Session** | A single time block in the Generated Schedule assigned to one subject |
| **Generated Schedule** | The day-by-day study plan produced by the Scheduler |
| **Scheduler** | The algorithm that creates and adapts the Generated Schedule |
| **Urgency Score** | A computed value derived from days until exam, subject difficulty, and incomplete coverage |
| **Streak** | A count of consecutive days on which the Student completed all planned Study Sessions |
| **Certificate Repository** | The secure, searchable document store for student achievements and files |
| **Document** | A file (PDF, image, etc.) uploaded to the Certificate Repository |
| **Notification** | An in-browser alert reminding the Student of an upcoming exam, deadline, or Study Session |
| **Local Storage** | Browser `localStorage` / `IndexedDB` used for all data persistence (no server required) |

---

## Requirements

### Requirement 1: User Registration and Authentication

**User Story:** As a new student, I want to create a secure account with a username and password so that my data is private and persists across browser sessions.

#### Acceptance Criteria

1.1 WHEN a visitor submits the registration form with a unique username and a password of at least eight characters, THE System SHALL create an account, hash the password using SHA-256 (or equivalent browser-native digest), and store the credentials in Local Storage.

1.2 IF a visitor submits a registration form with a username that already exists in Local Storage, THEN THE System SHALL display an error message stating that the username is taken and SHALL NOT create a duplicate account.

1.3 IF a visitor submits a registration form with a password shorter than eight characters, THEN THE System SHALL display an inline validation error and SHALL NOT submit the form.

1.4 WHEN a Student submits valid login credentials, THE System SHALL authenticate the Student, start a session token stored in `sessionStorage`, and redirect to the Dashboard.

1.5 IF a visitor submits login credentials that do not match any stored account, THEN THE System SHALL display a generic "Invalid username or password" error and SHALL NOT reveal which field is incorrect.

1.6 WHEN a Student clicks the logout control, THE System SHALL clear the session token from `sessionStorage` and redirect to the login page.

---

### Requirement 2: Academic Profile Setup

**User Story:** As a registered student, I want to enter my academic calendar, class timetable, daily schedule, and preferred study hours so that the system has the context it needs to plan my time.

#### Acceptance Criteria

2.1 WHEN a Student saves the Academic Calendar, THE System SHALL record semester start date, semester end date, and any holiday/break date ranges in Local Storage.

2.2 WHEN a Student adds a Class Timetable entry, THE System SHALL record the subject name, day of week, start time, end time, and room or location, and SHALL prevent overlap with existing timetable slots.

2.3 IF a Student attempts to add a Class Timetable entry whose time range overlaps an existing slot on the same day, THEN THE System SHALL display a conflict warning and SHALL NOT save the overlapping entry.

2.4 WHEN a Student saves Daily Schedule entries, THE System SHALL store non-class recurring or one-off commitments (label, day/date, start time, end time) and SHALL treat these blocks as unavailable for Study Sessions.

2.5 WHEN a Student sets preferred study hours, THE System SHALL store the daily start time and end time window outside which Study Sessions SHALL NOT be scheduled.

2.6 THE System SHALL allow the Student to edit or delete any Academic Profile entry at any time, and SHALL trigger a Scheduler re-run after any change.

---

### Requirement 3: Subject and Exam Management

**User Story:** As a student, I want to record my subjects with their difficulty levels and upcoming exam dates so that the system can prioritize my study plan.

#### Acceptance Criteria

3.1 WHEN a Student adds a subject, THE System SHALL record the subject name, a difficulty rating on a scale of one to five, and optionally a description or notes field.

3.2 WHEN a Student adds an exam for a subject, THE System SHALL record the exam date, start time, and exam type (midterm, final, quiz, or other) and SHALL associate it with the subject.

3.3 THE System SHALL allow a Student to add multiple exams per subject.

3.4 WHEN a Student edits or deletes a subject or exam, THE System SHALL update Local Storage and trigger a Scheduler re-run.

3.5 WHILE an exam date is within seven days of the current date, THE System SHALL visually highlight that subject's upcoming exam on the Dashboard.

---

### Requirement 4: Personalized Study Schedule Generation

**User Story:** As a student, I want the system to automatically generate a day-by-day study schedule that fits around my commitments and prioritizes subjects by urgency so that I study the right things at the right time.

#### Acceptance Criteria

4.1 WHEN the Student has completed Academic Profile setup and has at least one subject with an exam date, THE System SHALL generate a Generated Schedule covering each day from the current date to the last exam date.

4.2 THE Scheduler SHALL compute an Urgency Score for each subject as a function of days remaining until its next exam and its difficulty rating, giving higher scores to subjects with nearer exams and higher difficulty.

4.3 THE Scheduler SHALL allocate Study Sessions only within the Student's preferred study hours window, excluding Class Timetable slots and Daily Schedule commitments.

4.4 THE Scheduler SHALL distribute daily study time across subjects in proportion to their Urgency Scores, ensuring no subject with an upcoming exam within seven days receives zero sessions in that seven-day window.

4.5 THE System SHALL allow the Student to set a maximum daily study duration (in hours), and THE Scheduler SHALL not exceed this limit when placing Study Sessions.

4.6 WHEN the Generated Schedule is produced or updated, THE System SHALL save it to Local Storage and display it in a day-by-day view on the Schedule page.

---

### Requirement 5: Study Session Completion and Rescheduling

**User Story:** As a student, I want to mark study sessions as done and have the system automatically reschedule any sessions I missed so that I never fall behind.

#### Acceptance Criteria

5.1 WHEN a Student marks a Study Session as completed, THE System SHALL record a completion timestamp in Local Storage and SHALL visually distinguish the session as done.

5.2 WHEN the current date has passed a Study Session that has not been marked completed, THE System SHALL classify that session as missed.

5.3 WHEN a Study Session is classified as missed, THE System SHALL automatically find the nearest available free slot (respecting preferred study hours, class timetable, and daily schedule constraints) and SHALL create a rescheduled Study Session for that subject.

5.4 THE System SHALL display rescheduled sessions with a visual indicator distinguishing them from originally planned sessions.

5.5 WHEN a Student marks a rescheduled Study Session as completed, THE System SHALL record completion and SHALL update the subject's coverage progress accordingly.

---

### Requirement 6: Weekly Progress View

**User Story:** As a student, I want to see a weekly summary of my study progress so that I can understand how consistently I am following my plan.

#### Acceptance Criteria

6.1 THE System SHALL provide a weekly progress view showing, for each day of the selected week, the number of Study Sessions planned, completed, and missed.

6.2 THE System SHALL display a per-subject completion percentage for the selected week, calculated as completed sessions divided by total planned sessions for that subject in that week.

6.3 THE System SHALL render a visual progress indicator (bar or ring chart) for each subject's weekly completion using only HTML, CSS, and vanilla JavaScript (no external chart libraries).

6.4 WHEN a Student navigates to a past week, THE System SHALL display the historical completion data stored in Local Storage for that week.

---

### Requirement 7: Integrated Event Calendar

**User Story:** As a student, I want an integrated calendar where I can record and view exams, deadlines, and events so that I have a single overview of everything due.

#### Acceptance Criteria

7.1 THE System SHALL display a monthly calendar view showing all exams, deadlines, and custom events on their respective dates.

7.2 WHEN a Student adds a calendar event (exam, deadline, or custom), THE System SHALL record the event title, date, optional time, event type, and any notes, and SHALL display it on the calendar.

7.3 THE System SHALL support a list view alongside the monthly calendar, showing upcoming events sorted chronologically for the next thirty days.

7.4 WHEN a Student clicks a date on the calendar, THE System SHALL display a detail panel listing all events on that date with options to add, edit, or delete them.

7.5 WHEN a Student edits or deletes a calendar event that is also an exam linked to a subject, THE System SHALL propagate the change to the subject's exam record and trigger a Scheduler re-run.

---

### Requirement 8: Advance Notifications and Reminders

**User Story:** As a student, I want to receive timely reminders about upcoming exams, deadlines, and study sessions so that nothing slips through the cracks.

#### Acceptance Criteria

8.1 WHEN the System is open in the browser and an exam or deadline is within three days, THE System SHALL display a persistent banner notification on the Dashboard listing the approaching items.

8.2 WHEN the System is open in the browser and a Study Session is scheduled to begin within fifteen minutes, THE System SHALL display a toast notification with the subject name and session duration.

8.3 WHERE the browser supports the Web Notifications API and the Student has granted permission, THE System SHALL send a browser-native notification for events within three days even when the application tab is not in focus.

8.4 THE System SHALL allow the Student to configure reminder lead times (e.g., one day, three days, one week) for exam and deadline notifications from the Settings page.

8.5 IF the Student has not granted browser notification permission, THEN THE System SHALL display an in-app prompt requesting permission on first Dashboard load.

---

### Requirement 9: Certificate and Document Repository

**User Story:** As a student, I want a secure place to upload, categorize, search, and download my certificates and documents so that I can find them instantly without searching through old messages.

#### Acceptance Criteria

9.1 WHEN a Student uploads a Document, THE System SHALL store the file as a Base64-encoded blob in Local Storage, record the file name, upload date, file size, and category (certificate, transcript, assignment, other), and confirm successful upload.

9.2 THE System SHALL enforce a maximum individual file size of five megabytes and a total repository size of fifty megabytes stored in Local Storage, and SHALL display an error if either limit would be exceeded.

9.3 THE System SHALL allow the Student to assign one or more tags to any Document and to edit or remove tags at any time.

9.4 WHEN a Student enters a search term, THE System SHALL filter the repository and display Documents whose file name, category, or tags contain the search term (case-insensitive match).

9.5 WHEN a Student clicks the download control for a Document, THE System SHALL reconstruct the file from its Base64 representation and trigger a browser download with the original file name.

9.6 WHEN a Student deletes a Document, THE System SHALL remove its data from Local Storage after displaying a confirmation prompt.

9.7 THE System SHALL allow the Student to sort the Document list by upload date (newest first / oldest first), file name (A–Z / Z–A), or file size.

---

### Requirement 10: Study Streak and Habit Reinforcement

**User Story:** As a student, I want a streak counter that rewards me for completing all my planned study sessions each day so that I build a consistent study habit.

#### Acceptance Criteria

10.1 WHEN a Student completes all Study Sessions planned for a calendar day before midnight, THE System SHALL increment the Streak counter by one and persist the updated count in Local Storage.

10.2 IF a Student fails to complete all Study Sessions for a calendar day and that day has passed midnight, THEN THE System SHALL reset the Streak counter to zero.

10.3 THE System SHALL display the current Streak count prominently on the Dashboard, along with the Student's longest recorded Streak.

10.4 WHEN a Student achieves a Streak of seven, fourteen, thirty, or sixty days, THE System SHALL display a congratulatory badge and store the achievement in Local Storage.

10.5 WHILE a Streak is active, THE System SHALL display a motivational message on the Dashboard that updates daily.

---

### Requirement 11: Responsive Design and Accessibility

**User Story:** As a student, I want the application to work well on both desktop and mobile browsers so that I can use it on any device.

#### Acceptance Criteria

11.1 THE System SHALL be implemented using only HTML, CSS, and vanilla JavaScript with no external frameworks or libraries, and SHALL load correctly in any modern evergreen browser (Chrome, Firefox, Edge, Safari).

11.2 THE System SHALL adapt its layout using CSS media queries so that all primary functionality is fully usable on viewport widths from 320 px to 2560 px.

11.3 THE System SHALL achieve a Lighthouse Accessibility score of at least 90 by using semantic HTML elements, ARIA attributes where appropriate, and a color contrast ratio of at least 4.5:1 for all text.

11.4 THE System SHALL support keyboard navigation for all interactive controls, with visible focus indicators.

11.5 THE System SHALL display meaningful empty-state messages and loading indicators wherever content is being computed or no data exists yet.
