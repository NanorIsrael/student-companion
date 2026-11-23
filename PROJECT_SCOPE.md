# PROJECT SCOPE DOCUMENT

# Student Academic Management Platform

**Document Version:** 1.1  
**Project Type:** Web Application / Student Productivity Platform (mobile-first)  
**Development Approach:** AI-Assisted, Iterative Development  
**Document Status:** Revised Project Scope — Phase 1 decisions resolved (see Section 16, Decision Log)

---

# 1. Project Overview

## 1.1 Project Description

The Student Academic Management Platform is a centralized application designed to help students organize, manage, and track their academic responsibilities.

Students often struggle to keep track of their class schedules, assignments, tests, examinations, and submission deadlines. Academic information is frequently distributed across different platforms, communication channels, lecture notes, and personal calendars.

This makes it difficult for students to stay organized, prioritize responsibilities, and manage their time effectively.

The platform aims to address this problem by providing a centralized environment where students can manage their academic activities, monitor upcoming deadlines, and receive timely reminders — including by email, so that reminders reach students even when they are not using the application.

## 1.2 Product Vision

To empower students to take control of their academic lives through a simple, centralized, and reliable platform that helps them organize their schedules, manage deadlines, and stay on top of their academic responsibilities, enabling them to become more productive, organized, and successful in their studies.

## 1.3 Problem Statement

Students struggle to effectively organize and keep track of their academic activities, including class schedules, assignments, tests, examinations, and deadlines.

This makes it difficult for them to manage their time, prioritize academic responsibilities, and stay on top of important tasks, potentially leading to missed deadlines, poor preparation, and increased academic stress.

## 1.4 Primary Target Audience

University and tertiary institution students who need a centralized solution for managing their academic activities. Most target users primarily use a smartphone, often on mobile data, so the product is designed **mobile-first**.

### Primary Customer Persona

**Name:** Ama Mensah  
**Age:** 22  
**Occupation:** Undergraduate Computer Science Student

**Goals:**

- Stay organized and keep track of academic activities.
- Avoid missing assignment deadlines and examinations.
- Manage time effectively between classes, assignments, and personal activities.
- Improve academic performance.

**Problems:**

- Difficulty keeping track of multiple assignments, tests, and examination dates.
- Academic information is scattered across WhatsApp groups, lecture notes, and different platforms.
- Difficulty prioritizing tasks and managing study schedules.
- Sometimes remembers important deadlines when it is almost too late.

**Context that shapes the design:**

- Uses an Android smartphone as her main device; a laptop occasionally.
- Often on limited or paid mobile data.
- Learns about deadlines in WhatsApp groups, usually while on her phone, so capturing a task must be fast.
- Checks email on her phone, so email reminders reach her when the app is closed.

---

# 2. Project Objectives

The primary objectives of the platform are:

1. Provide students with a centralized platform for managing academic activities.
2. Simplify the process of creating and managing class schedules.
3. Help students track assignments, tests, projects, and examinations.
4. Reduce the likelihood of students missing important academic deadlines.
5. Improve student productivity through reminders and task management.
6. Provide a clear overview of upcoming and completed academic activities.

---

# 3. Project Scope

The project is planned in three development phases.

**Only Phase 1 (MVP) is in scope.** Future-phase features must not be implemented unless explicitly authorized.

## 3.1 Phase 1: MVP - Core Academic Management

**Objective:** Provide the essential functionality students need to organize and track their academic responsibilities.

### Feature 1: User Authentication and Account Management

Students should be able to create and manage their accounts.

Functional requirements:

- User registration (full name, email, password, time zone).
- User login and logout.
- Password reset via an emailed, single-use, time-limited link.
- Basic user profile management:
  - Full name.
  - Time zone (pre-filled from the browser at registration).
  - Default reminder preference (optional; see Feature 5).
  - Email reminders on/off.
- Change password.
- Account deletion (soft delete; see rules below).
- Secure authentication and session management.

Rules:

- **Email verification is not required in Phase 1.** Accounts are usable immediately after registration.
- **Account deletion is a soft delete:**
  - The user's `deleted_at` is set and all active sessions are invalidated.
  - All pending reminders for the user are cancelled; no further emails are sent.
  - A soft-deleted user cannot log in, and their data is excluded from every query.
  - The email address becomes available for a new registration. The original email moves to `deleted_email` and is replaced with a unique placeholder (see 7.1).
  - The user must confirm deletion by re-entering their password.
  - Account restoration and permanent purge are not part of Phase 1 (see Section 8 and Open Items).

### Feature 2: Class Schedule Management

Students should be able to create and manage their class timetables.

Functional requirements:

- Create a class schedule entry.
- Specify course name (required) and course code (optional).
- Specify class venue or location (optional).
- Specify one or more weekly meeting slots (day of week, start time, end time) **in a single form**, so a course that meets Monday and Thursday is entered once.
- Specify a **start date and end date** for each class schedule (the term or semester period). Classes recur weekly only within this date range.
- Edit existing class schedules.
- Delete class schedules.
- View the weekly timetable.
- View upcoming classes.
- Duplicate an existing class entry to speed up data entry.

Rules:

- `end_time` must be after `start_time`; `end_date` must be on or after `start_date`.
- **Overlapping classes: warn, do not block.** When a new or edited slot overlaps an existing slot on the same weekday with an overlapping date range, the form shows a warning naming the conflicting class. The student can save anyway after confirming. Overlapping classes are shown side by side in the timetable and calendar. (Rationale: real timetables sometimes contain clashes, such as an elective clash or a lab overlapping a tutorial, and blocking would stop students recording their actual schedule.)
- The start and end dates of the most recently saved class are pre-filled on the next new class, so students only enter term dates once in practice.

**Courses (no standalone course management in Phase 1):**

- There is no separate course management screen.
- Courses are created implicitly from the class schedule form. The course field is a combobox: the student either picks one of their existing courses or types a new one.
- The task form offers the student's existing courses as an optional selection.
- Editing a course name or code from the class form updates it everywhere it is referenced.
- Course names are unique per user (case-insensitive) to prevent duplicates.
- A course that no longer has any class schedules or tasks referencing it is removed automatically.

### Feature 3: Assignment and Task Management

Students should be able to record and track academic responsibilities.

Supported activity types:

- Assignment.
- Test.
- Examination.
- Project.
- Other.

**Examinations and tests are treated the same as assignments:** they are tasks with a date and time (the deadline, or the start time of the exam/test). No separate venue, duration, or event model is required in Phase 1. Students may record the exam venue in the description. Activity types remain visually distinct in the UI.

Functional requirements:

- Create an academic task.
- Specify task title (required) and description (optional).
- Select the activity type (defaults to Assignment).
- Optionally associate the task with a course.
- Set a due date and time (required).
- Set task priority (defaults to Medium).
- Optionally configure one or more reminders.
- Edit and delete tasks.
- Mark tasks as completed, and reopen a completed task.
- View pending and completed tasks.
- Identify overdue tasks.
- Filter the task list by status (pending / completed / overdue), type, and course.

Rules:

- **Quick add:** a task can be created with only a title and a due date/time. All other fields use defaults. This is the primary entry path on mobile (see Section 5.6).
- A task is **overdue** when its status is Pending and its due date/time is in the past. Overdue is derived and never stored.
- Marking a task completed sets `completed_at`; reopening clears it.
- Completing or deleting a task cancels its pending reminders.
- Changing a task's due date recalculates its pending relative reminders (see Feature 5).

### Feature 4: Centralized Academic Calendar

Students should have a centralized calendar containing their academic activities.

Functional requirements:

- Provide monthly and weekly calendar views. On mobile, the default is a day/agenda-style list that fits narrow screens, with a week strip for navigation.
- Display class schedules (expanded from weekly recurrence within each class's start/end date range).
- Display assignment deadlines.
- Display test and examination dates.
- Allow students to navigate between dates (previous/next, jump to today).
- Allow students to select an activity to view its details.
- Visually distinguish between different activity types (color and label/icon; color alone must not be the only indicator).

### Feature 5: Deadline Reminders and Notifications

Students should receive reminders about important academic activities.

**Delivery channels in Phase 1:**

- **Email** (primary channel; reaches students when the app is closed).
- **In-app notifications** (notification list with unread count).

Browser push and mobile push notifications are not part of Phase 1.

Functional requirements:

- Allow reminders to be configured for academic tasks.
- Provide preset reminder options: at due time, 15 minutes before, 1 hour before, 1 day before, 2 days before, 1 week before.
- Support a custom reminder date/time.
- Allow up to 3 reminders per task.
- **Default reminders are optional:** students may set a default reminder (for example, "1 day before") in their profile. When it is set, new tasks are pre-filled with it and the student can remove or change it per task. When it is not set (the initial state), new tasks have no reminder unless one is added.
- When a reminder becomes due, the system:
  1. Creates an in-app notification.
  2. Sends an email (if the user has email reminders enabled).
- Display notification history (paginated, newest first).
- Mark a notification as read, and mark all as read.
- Prevent duplicate reminders for the same scheduled notification.
- Provide clear notification and email messages identifying the relevant activity (title, type, course, due date/time in the user's time zone, and a link to the task).

Rules:

- Reminders are stored as an absolute UTC time (`remind_at`). Reminders created from a preset also store their `offset_minutes` so they can be recalculated if the due date changes.
- Reminders whose time is already in the past when saved are rejected with a clear validation message.
- **Duplicate prevention:**
  - A unique constraint on (`task_id`, `remind_at`) prevents duplicate reminder records.
  - The reminder worker claims each due reminder atomically (status `pending` → `processing`) so a reminder is processed only once, even with multiple workers or retries.
  - At most one in-app notification is created per reminder (unique `reminder_id` on Notification).
- Failed email sends are retried a limited number of times (for example, 3) before the reminder is marked `failed`. The in-app notification is still created.
- Reminders are processed by a background job/scheduler that runs independently of user sessions (for example, every minute).
- Reminders for completed or deleted tasks, or for soft-deleted users, are cancelled and never sent.

### Feature 6: Academic Dashboard

The dashboard should provide students with an overview of their academic responsibilities.

Functional requirements:

- Display today's and upcoming classes (today, and the next class if none remain today).
- Display upcoming assignments, tests, and examinations (due within the next 7 days).
- Display pending tasks.
- Display overdue tasks (shown first and highlighted).
- Display recently completed tasks (completed within the last 7 days).
- Provide quick navigation to create a new task (quick add) or class schedule.
- Display the unread notification count.

The dashboard should prioritize information that requires the student's attention: overdue, then due today, then upcoming.

For new users, the dashboard shows an onboarding checklist instead of empty lists (see Section 5.1).

---

# 4. User Roles and Permissions

The MVP will support one primary user role.

## Student

Students should be able to:

- Register and authenticate.
- Manage their personal profiles.
- Create and manage their class schedules.
- Create and manage academic tasks.
- View their academic calendar.
- Configure reminders.
- View their academic dashboard.
- Manage their notifications.
- Delete their account.

Students must only have access to their own academic information. Every query must be scoped to the authenticated user. Requests for another user's resources must return "not found", so the response does not reveal whether the resource exists.

There is no requirement for administrative accounts, lecturers, or institutional administrators in the MVP.

---

# 5. Primary User Workflows

The application should support the following workflows.

## 5.1 Registration and Onboarding

Onboarding is designed to get a student from sign-up to a useful dashboard in about two minutes, on a phone.

1. Student opens the application and creates an account (full name, email, password; time zone detected automatically).
2. Student is logged in immediately (no email verification) and taken to a **skippable 3-step setup**:
   1. **Term dates:** "When does your semester start and end?" Saved and pre-filled into every class added during setup.
   2. **Add your classes (rapid entry):** a compact form for course name, optional code, venue, and one or more day/time slots, with **"Save & add another"**. The form keeps the venue and term dates from the previous entry. A live mini-timetable shows the classes added so far. Overlap warnings appear inline.
   3. **Your next deadline:** a quick-add prompt ("What's due next?") for a title and due date, plus an optional prompt to set a default reminder (for example, "Remind me 1 day before deadlines by email").
3. Student lands on the dashboard.
4. If any setup step was skipped, the dashboard shows an **onboarding checklist** ("Add your classes", "Add your first task", "Set a default reminder") until each item is done or dismissed.

Principles for low onboarding effort:

- Value first: the app is useful with a single task, so a full timetable is never required up front.
- Enter shared information once: term dates and venue carry over between entries, and multiple weekly slots per course go in one form.
- Sensible defaults: Assignment type, Medium priority, and the student's default reminder.
- Everything in setup can be skipped or finished later.
- Timetable import, photo/OCR capture, and university portal integration are **not** part of Phase 1.

## 5.2 Creating a Class Schedule

1. Student navigates to Timetable.
2. Student selects Add Class.
3. Student selects an existing course or types a new course name (and optional code).
4. Student adds one or more weekly slots (day, start time, end time) and an optional venue.
5. Student confirms the start and end dates (pre-filled).
6. System validates the input and warns about any overlaps; the student confirms or adjusts.
7. System stores the schedule.
8. The class appears in the student's timetable, calendar, and dashboard.

## 5.3 Creating an Academic Task

1. Student taps Add Task (available from the dashboard, the task list, and a persistent action button on mobile).
2. Student enters a title and due date/time. This is enough to save.
3. Optionally, student expands "More options" to set:
   - Description.
   - Activity type (default: Assignment).
   - Course.
   - Priority (default: Medium).
   - Reminders (pre-filled with the default reminder, if one is set).
4. Student saves the task.
5. System validates the input and schedules any reminders.
6. The task appears in the dashboard, task list, and academic calendar.

## 5.4 Completing an Academic Task

1. Student opens their task list or dashboard.
2. Student marks a pending task as completed (directly from the list, without opening the task).
3. System sets the status to Completed, records `completed_at`, and cancels pending reminders.
4. The completed task is reflected in the dashboard and task list. An "Undo" option is shown briefly.

## 5.5 Receiving Deadline Reminders

1. Student creates or edits a task with one or more reminders.
2. System schedules the reminders.
3. When a reminder time is reached, the background job creates an in-app notification and sends an email.
4. Student reads the email or the in-app notification.
5. Student follows the link to the associated task (after login, if needed).

## 5.6 Quick Capture from a Phone

1. Student sees a deadline announced (for example, in a WhatsApp group).
2. Student opens the app and taps the persistent Add Task button.
3. Student enters a title and due date and saves. With a default reminder set, the reminder is applied automatically.

## 5.7 Deleting an Account

1. Student opens Profile → Delete account.
2. System explains the consequences and asks for the password.
3. System soft-deletes the account, cancels reminders, ends all sessions, and returns the student to the landing page.

---

# 6. Non-Functional Requirements

The application should satisfy the following quality requirements.

## 6.1 Security

- Secure password storage using a modern password hashing algorithm (for example, Argon2id or bcrypt).
- Protect authenticated endpoints.
- Enforce user-level data access restrictions on every query.
- Validate and sanitize user inputs on both client and server.
- Avoid exposing sensitive information in API responses (never return password hashes, reset tokens, or internal errors).
- Use secure session or token management (HttpOnly, Secure, SameSite cookies, or equivalent).
- Password reset tokens are single-use, expire (for example, after 1 hour), and are stored hashed.
- Password reset requests return the same response whether or not the email exists.
- Email templates must escape user-provided content.
- **Rate limiting is deferred** (see Section 8). This is an accepted Phase 1 risk.

## 6.2 Performance

- Dashboard information should load efficiently (target: dashboard data in a single request or a small number of requests).
- API responses should be optimized.
- Avoid unnecessary database queries (no N+1 queries).
- Use pagination for potentially large collections (tasks, notifications).
- Provide loading states for asynchronous operations.
- Keep the initial page weight small for users on mobile data. Avoid heavy dependencies; calendar libraries must be evaluated for bundle size.

## 6.3 Usability

- Provide a clean and intuitive interface.
- Ensure navigation is consistent.
- Provide clear success and error feedback.
- Make important academic information easy to identify.
- Minimize unnecessary steps when creating academic activities (quick add, defaults, carry-over values).
- Display all dates and times in the user's time zone.

## 6.4 Responsiveness (Mobile-First)

The application is designed **mobile-first**: layouts are designed for small screens first and enhanced for larger screens.

The application must support:

- Mobile devices (primary; minimum width 360px).
- Tablets.
- Desktop computers.

Mobile requirements:

- Bottom navigation for primary sections (Dashboard, Timetable, Tasks, Calendar) on small screens.
- Touch targets of at least 44×44px.
- Persistent Add Task action on mobile.
- Native date/time inputs where they provide a good experience.

## 6.5 Accessibility

- Target **WCAG 2.1 Level AA**.
- Full keyboard navigation and visible focus states.
- Sufficient color contrast; do not rely on color alone to convey activity type or status.
- Proper labels for form fields and meaningful announcements for errors.

## 6.6 Maintainability

- Follow a modular and maintainable architecture.
- Separate business logic from presentation logic.
- Use consistent naming conventions.
- Avoid unnecessary code duplication.
- Implement appropriate error handling.
- Include documentation for important components and workflows.

## 6.7 Time Handling

- Store all instants (task due date, reminder time, timestamps) in UTC.
- Store class times as local wall-clock times (`day_of_week`, `start_time`, `end_time`), interpreted in the user's time zone.
- Store the user's IANA time zone (for example, `Africa/Accra`) on the user record.
- Format dates and times in emails in the user's time zone.

---

# 7. Data Requirements

The Phase 1 application uses the following entities. All tables use UUID primary keys (generated by PostgreSQL) and `created_at`/`updated_at` timestamps unless noted.

**Implementation:** the schema is defined in `src/db/schema/` (Drizzle ORM) with migrations in `src/db/migrations/`. Integration tests in `tests/integration/` verify the constraints below against a real database.

**Ownership is enforced by the database:** child tables use composite foreign keys on `(id, user_id)`, so a class schedule or task can only reference a course owned by the same user, and a reminder can only reference a task owned by the same user.

## 7.1 User

Authentication tables follow Better Auth's required shape (see D15).

| Attribute                         | Notes                                                                                |
| --------------------------------- | ------------------------------------------------------------------------------------ |
| id                                | Primary key                                                                          |
| full_name                         | Required, 1–120 characters (Better Auth's `name` field)                              |
| email                             | Required; unique; must be stored lowercase (check constraint)                        |
| email_verified                    | Boolean, default false (required by Better Auth; unused in Phase 1)                  |
| image                             | Nullable (required by Better Auth; unused in Phase 1)                                |
| timezone                          | Required; IANA name, for example `Africa/Accra`; default `UTC`                       |
| default_reminder_offset_minutes   | Nullable; null means no default reminder; 0–10080 (up to 7 days)                     |
| email_reminders_enabled           | Boolean, default true                                                                |
| onboarding_completed_at           | Nullable; set when the setup flow is finished or skipped                             |
| onboarding_checklist_dismissed_at | Nullable; set when the dashboard checklist is dismissed                              |
| last_active_at                    | Nullable; supports usage metrics (Section 11)                                        |
| deleted_at                        | Nullable; soft delete marker                                                         |
| deleted_email                     | Nullable; the original email of a soft-deleted user (set together with `deleted_at`) |
| created_at, updated_at            |                                                                                      |

There is no `password_hash` column on the user: the password hash is stored in `accounts.password` (see 7.2).

**Soft delete and email reuse (D16):** on deletion, the original email moves to `deleted_email` and `email` is replaced with a unique placeholder (`deleted+<id>@deleted.invalid`). A plain unique index on `email` then lets the address register again. Better Auth never finds the deleted account by email.

## 7.2 Authentication Tables (Better Auth)

| Table           | Purpose                                                                                                                                                                              |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `sessions`      | Database sessions: token (unique), expiry, IP address, user agent, `user_id` (cascade delete).                                                                                       |
| `accounts`      | Credentials per provider. For email/password, `password` holds the hash. Never exposed.                                                                                              |
| `verifications` | Short-lived tokens, including password reset tokens: `identifier`, `value`, `expires_at`. Stored hashed (`verification.storeIdentifier: "hashed"`) and deleted once used or expired. |

This replaces the separate Password Reset Token table proposed earlier. Better Auth provides single-use, expiring, hashed reset tokens through `verifications`.

## 7.3 Course

There is no management UI; courses are created implicitly (see Feature 2).

| Attribute              | Notes                                                         |
| ---------------------- | ------------------------------------------------------------- |
| id                     | Primary key                                                   |
| user_id                | FK → User                                                     |
| course_name            | Required, 1–120 characters; unique per user, case-insensitive |
| course_code            | Optional, up to 20 characters                                 |
| created_at, updated_at |                                                               |

The scope's original `description` attribute is removed for Phase 1. A course cannot be deleted while any class schedule or task references it (`ON DELETE RESTRICT`). The application removes it once it is unused.

## 7.4 Class Schedule

One record per course offering for a date range, with one or more weekly slots.

| Attribute              | Notes                                              |
| ---------------------- | -------------------------------------------------- |
| id                     | Primary key                                        |
| user_id                | FK → User                                          |
| course_id              | FK → Course, required                              |
| venue                  | Optional                                           |
| start_date             | Required; first date the class recurs              |
| end_date               | Required; last date the class recurs; ≥ start_date |
| created_at, updated_at |                                                    |

## 7.5 Class Slot

A weekly meeting time belonging to a class schedule.

| Attribute              | Notes                                               |
| ---------------------- | --------------------------------------------------- |
| id                     | Primary key                                         |
| class_schedule_id      | FK → Class Schedule; cascade delete                 |
| day_of_week            | 0–6 (Monday = 0, by convention, documented in code) |
| start_time             | Local time                                          |
| end_time               | Local time; must be > start_time (check constraint) |
| created_at, updated_at |                                                     |

Unique (`class_schedule_id`, `day_of_week`, `start_time`): the same slot cannot be entered twice for one class.

## 7.6 Academic Task

| Attribute              | Notes                                                                                 |
| ---------------------- | ------------------------------------------------------------------------------------- |
| id                     | Primary key                                                                           |
| user_id                | FK → User                                                                             |
| course_id              | Nullable FK → Course                                                                  |
| title                  | Required                                                                              |
| description            | Optional                                                                              |
| task_type              | `assignment` \| `test` \| `examination` \| `project` \| `other`; default `assignment` |
| priority               | `low` \| `medium` \| `high`; default `medium`                                         |
| due_at                 | Required; UTC timestamp. For tests and exams, the start time                          |
| status                 | `pending` \| `completed`; default `pending`                                           |
| completed_at           | Nullable; set when completed, cleared when reopened                                   |
| created_at, updated_at |                                                                                       |

Overdue is derived: `status = pending AND due_at < now()`.

Constraints: title 1–200 characters; description up to 5,000 characters; `completed_at` is set if and only if `status = completed`.

## 7.7 Reminder

| Attribute              | Notes                                                              |
| ---------------------- | ------------------------------------------------------------------ |
| id                     | Primary key                                                        |
| user_id                | FK → User                                                          |
| task_id                | FK → Academic Task; cascade delete                                 |
| remind_at              | Required; UTC timestamp                                            |
| offset_minutes         | Nullable; set for preset reminders, null for custom times          |
| status                 | `pending` \| `processing` \| `sent` \| `failed` \| `cancelled`     |
| attempts               | Integer, default 0                                                 |
| processing_started_at  | Nullable; set when the worker claims the reminder (crash recovery) |
| sent_at                | Nullable; required when status is `sent`                           |
| last_error             | Nullable; internal only, never shown to users                      |
| created_at, updated_at |                                                                    |

Constraints: unique (`task_id`, `remind_at`); the task must belong to the same user; at most 3 reminders per task (enforced in application logic).

## 7.8 Notification

| Attribute         | Notes                                                                          |
| ----------------- | ------------------------------------------------------------------------------ |
| id                | Primary key                                                                    |
| user_id           | FK → User                                                                      |
| reminder_id       | Nullable FK → Reminder; unique (prevents duplicate notifications per reminder) |
| related_task_id   | Nullable FK → Academic Task; set null on task delete                           |
| notification_type | `task_reminder` (Phase 1); extensible                                          |
| title             | Required                                                                       |
| message           | Required                                                                       |
| is_read           | Boolean, default false                                                         |
| created_at        |                                                                                |

The `reminder_id` foreign key is `DEFERRABLE INITIALLY DEFERRED` (migration 0002). Deleting a task cascades to notifications along two paths: via `related_task_id` and via the task's reminders. An immediate check would reject the delete.

## 7.9 Relationships and Deletion Behaviour

| Action                | Effect                                                                                                                                                                                                  |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Delete class schedule | Its class slots are deleted. If the course has no remaining schedules or tasks, the course is deleted.                                                                                                  |
| Delete task           | Its reminders are deleted. Its notifications remain in history with `related_task_id` set to null and show as "task deleted". If the course has no remaining schedules or tasks, the course is deleted. |
| Complete task         | Pending reminders → `cancelled`.                                                                                                                                                                        |
| Reopen task           | Reminders whose time is still in the future may be re-activated, or the student re-adds them.                                                                                                           |
| Change task due date  | Pending reminders with `offset_minutes` are recalculated; custom reminders are kept, unless they now fall after the due date or in the past, in which case the student is asked to adjust them.         |
| Soft-delete user      | `deleted_at` set; sessions invalidated; pending reminders → `cancelled`; data retained but excluded from all queries.                                                                                   |

## 7.10 Indexes

- `academic_tasks (user_id, status, due_at)` for dashboard and task list queries; `academic_tasks (user_id, course_id)`.
- `reminders (remind_at) WHERE status = 'pending'` for the reminder worker; `reminders (processing_started_at) WHERE status = 'processing'` for crash recovery.
- `class_schedules (user_id, start_date, end_date)`, `class_schedules (course_id)`; class slots are covered by their unique (`class_schedule_id`, `day_of_week`, `start_time`).
- `notifications (user_id, created_at DESC)` for history; `notifications (user_id) WHERE is_read = false` for the unread count; `notifications (related_task_id)`.
- Unique `users (email)`; unique `courses (user_id, lower(course_name))`.
- Better Auth: `sessions (user_id)`, unique `sessions (token)`, `accounts (user_id)`, `verifications (identifier)`.

---

# 8. Out of Scope for the MVP

The following features are explicitly excluded from Phase 1.

- AI-powered study planning.
- AI academic assistants.
- Automatic assignment generation.
- Grade and GPA tracking.
- Student-to-student collaboration.
- Study groups and chat functionality.
- University portal integrations.
- Lecturer and administrator dashboards.
- Document and file storage.
- Course registration.
- Subscription and payment functionality.
- Native Android and iOS applications.
- **Standalone course management screens** (courses are created implicitly; see Feature 2).
- **Email verification.**
- **Rate limiting and brute-force protection** (accepted risk; to be added before a broad public launch).
- **Browser push and mobile push notifications.**
- **Separate exam/event model** (exams are treated as tasks).
- **One-off class exceptions** (cancelled, rescheduled, or make-up classes).
- **Timetable import, photo/OCR capture, or bulk file upload.**
- **Account restoration and permanent data purge** after soft delete.
- **Recurring academic tasks.**

Do not implement these features as part of the MVP.

---

# 9. Future Development Roadmap

Future phases are listed for direction only. They have no committed timelines.

## Phase 2: Enhancement and Engagement

Objective: Improve productivity and encourage students to use the platform consistently.

Potential features:

- Advanced reminder preferences (quiet hours, digest emails, per-type defaults).
- Browser/web push notifications.
- Advanced task prioritization.
- Task completion analytics.
- Recurring academic tasks.
- External calendar synchronization (for example, iCal export).
- Improved academic progress summaries.
- One-off class exceptions (cancellations, make-up classes).
- Standalone course management.
- Rate limiting and email verification.
- Account restoration window and permanent data purge policy.

## Phase 3: Advanced Features and Expansion

Objective: Introduce advanced capabilities and expand the product's value.

Potential features:

- AI-powered study planning recommendations.
- Grade and GPA tracking.
- Study group functionality.
- University portal integrations.
- Academic performance analytics.

Future features should be validated against user needs before implementation.

---

# 10. MVP Acceptance Criteria

The MVP will be considered functionally complete when the following conditions are satisfied.

## Authentication and Account

- Students can register and are logged in without email verification.
- Students can log in and log out.
- Password reset by email works; reset links are single-use and expire.
- Unauthorized users cannot access protected resources.
- Students can update their profile, time zone, and reminder preferences.
- Students can soft-delete their account; afterwards they cannot log in and receive no further reminder emails.

## Onboarding

- A new student can complete setup (term dates, classes, first task) or skip it.
- Skipped steps appear as a dashboard checklist.

## Class Schedule

- Students can create, edit, duplicate, and delete class schedules.
- A course with multiple weekly meeting times can be entered in a single form.
- Class schedules display the correct days and times.
- Recurring weekly schedules display only within their start and end dates.
- Overlapping classes produce a warning but can still be saved.
- Students cannot access another user's schedules.

## Academic Tasks

- Students can create a task with only a title and due date.
- Students can create, edit, and delete tasks.
- Students can assign task types (including Test and Examination) and priorities.
- Students can specify deadlines.
- Students can mark tasks as completed and reopen them.
- Overdue tasks are correctly identified.
- Task information appears consistently across the dashboard and calendar.

## Academic Calendar

- The calendar displays classes and academic tasks.
- Users can navigate between dates.
- Activity details can be accessed from the calendar.
- Calendar information reflects changes made to schedules and tasks.
- The calendar is usable on a 360px-wide screen.

## Notifications

- Students can configure reminders (presets and custom), up to 3 per task.
- Students can optionally set a default reminder, which pre-fills new tasks.
- Reminders trigger at the configured time (within the scheduler interval), sending an email and creating an in-app notification.
- Notifications and emails reference the correct academic activity and show times in the user's time zone.
- Duplicate notifications and emails are avoided, including when the worker restarts or retries.
- Reminders for completed or deleted tasks are not sent.
- Students can view their notification history and mark notifications as read.

## Dashboard

- Students can see upcoming classes.
- Students can see upcoming academic tasks.
- Pending, completed, and overdue tasks are distinguishable.
- Dashboard information updates when activities are created or modified.

## General Quality

- The application is mobile-first and works on mobile, tablet, and desktop screens.
- Forms validate user inputs on client and server.
- Errors are communicated clearly.
- Core user workflows pass integration or end-to-end tests.
- User data is isolated appropriately.

---

# 11. Success Metrics

The following metrics should be used to evaluate the MVP.

| Metric                           | Purpose                                              | Data source                                                          |
| -------------------------------- | ---------------------------------------------------- | -------------------------------------------------------------------- |
| Weekly Active Users              | Measure regular product usage.                       | Login/activity events                                                |
| Number of Academic Tasks Created | Measure adoption of task management.                 | `academic_tasks.created_at`                                          |
| Task Completion Rate             | Understand whether students complete recorded tasks. | `status`, `completed_at`                                             |
| Missed Deadline Rate             | Evaluate whether deadline management improves.       | Tasks where `completed_at > due_at`, or still pending after `due_at` |
| Reminder Engagement              | Understand the usefulness of notifications.          | Notification read rate; email link clicks                            |
| Onboarding Completion            | Measure whether setup is low-friction.               | Setup steps completed vs skipped                                     |
| User Retention                   | Measure continued product adoption.                  | Cohort activity events                                               |

The MVP must record the minimal events needed for these metrics (for example, a `last_active_at` or simple activity log). Baseline measurements should be collected before setting numerical improvement targets. No third-party analytics tool is required in Phase 1.

---

# 12. Development Guidelines for AI Agents

AI development agents must follow these instructions throughout implementation.

## 12.1 General Development Principles

1. Treat this document as the primary source of truth for project requirements.
2. Implement Phase 1 only unless explicitly instructed otherwise.
3. Do not introduce features that are not included in the approved scope.
4. Prefer simple, maintainable, and modular solutions.
5. Avoid unnecessary dependencies.
6. Do not introduce unnecessary architectural complexity.
7. Prioritize functionality, security, usability, and maintainability.
8. Follow established project conventions once the repository structure is available.
9. Do not silently make major architectural or technology decisions.
10. Document important assumptions and decisions (add them to Section 16).

## 12.2 Before Starting Development

The repository has been reset; the previous Vite/React scaffold was removed. Development starts from an empty project.

The agent must:

1. Review the requirements in this document.
2. Propose a technology stack and explain the trade-offs before implementation, covering:
   - Frontend and backend frameworks.
   - Database (relational, with migrations).
   - Authentication/session approach.
   - Email provider for reminders and password reset.
   - Background job/scheduler for reminders.
   - Hosting and deployment target.
3. Propose an implementation plan.
4. Identify dependencies and potential technical risks.

Do not begin implementation until the stack has been approved.

## 12.3 Implementation Approach

Development should follow an incremental approach.

Recommended implementation order:

1. Project initialization and configuration (mobile-first layout shell, CI, linting, test setup).
2. Database design and migrations.
3. Authentication and account management (including password reset email and soft delete).
4. Class schedule management (including implicit courses, slots, date ranges, overlap warnings).
5. Academic task management (including quick add).
6. Academic calendar.
7. Reminder and notification functionality (email delivery and background worker).
8. Academic dashboard.
9. Onboarding flow and checklist.
10. Testing, bug fixes, and documentation.

Each feature should be implemented and tested before proceeding to the next major feature.

## 12.4 Code Quality Requirements

- Use clear and descriptive names.
- Keep functions and components focused.
- Implement reusable components where appropriate.
- Validate data on both client and server.
- Handle loading, empty, success, and error states.
- Avoid hardcoded configuration and secrets.
- Use environment variables for sensitive configuration (database URL, session secret, email provider credentials, app base URL).
- Implement appropriate database constraints.
- Avoid exposing internal errors to users.
- Write tests for critical business logic and workflows, in particular:
  - Overdue derivation.
  - Class recurrence expansion within date ranges.
  - Overlap detection.
  - Reminder scheduling, recalculation, cancellation, and duplicate prevention.
  - Time zone conversion.
  - User data isolation.

## 12.5 UI/UX Requirements

The interface should be:

- Mobile-first.
- Modern and minimal.
- Easy to navigate.
- Responsive.
- Consistent in typography, spacing, and visual hierarchy.
- Accessible (WCAG 2.1 AA), including appropriate contrast and keyboard navigation.

Prioritize the academic dashboard, timetable, task list (with quick add), and calendar as the application's primary user experiences.

Avoid adding decorative elements that interfere with usability.

---

# 13. Project Deliverables

The development process should produce the following deliverables:

1. Working application source code.
2. Database schema and migrations.
3. Authentication implementation (including password reset and soft delete).
4. Functional student dashboard.
5. Class schedule management module.
6. Academic task management module.
7. Academic calendar.
8. Reminder and notification system (in-app and email, with background worker).
9. Onboarding flow.
10. Automated tests for critical functionality.
11. Environment configuration example (`.env.example`).
12. Installation and setup instructions.
13. API documentation, if a backend API is implemented.
14. Project README.
15. Deployment documentation (including how to run the reminder worker and configure email).

---

# 14. Definition of Done

A feature should not be considered complete merely because its interface has been created.

A feature is considered complete when:

- Its requirements have been implemented.
- Its user workflow works end to end.
- It works on a mobile-sized screen.
- Data is correctly persisted.
- Appropriate validation is implemented.
- Loading, empty, and error states are handled.
- Authorization and data ownership are enforced.
- Relevant automated tests pass.
- The implementation does not break existing functionality.
- Relevant documentation is updated.

---

# 15. Final Project Direction

The primary objective is to build a reliable and easy-to-use academic management platform that helps students organize their academic responsibilities in one centralized location.

The first release must prioritize solving the fundamental organizational problem rather than attempting to build an extensive student productivity ecosystem.

**The MVP should answer one fundamental question:**

Can we help students organize their academic responsibilities in one place and reduce the likelihood of missing important academic activities?

All Phase 1 development decisions should support this objective.

---

# 16. Decision Log

| #   | Decision                                                                                                                                                              | Rationale                                                                                                                                    |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| D1  | Email is the primary reminder channel, alongside in-app notifications. Browser and mobile push are excluded.                                                          | In-app reminders do not reach students who are not using the app. Email infrastructure is already required for password reset.               |
| D2  | Class schedules have a start date and end date (no separate Term entity).                                                                                             | Simplest model that stops classes recurring forever. Pre-filling term dates removes the repeated-entry cost a Term entity would solve.       |
| D3  | Examinations and tests are tasks, with the same fields as assignments.                                                                                                | Keeps one model. The venue can go in the description.                                                                                        |
| D4  | No standalone course management. Courses are created implicitly via the class form and selected in the task form.                                                     | Reduces Phase 1 scope while keeping consistent course references between classes and tasks.                                                  |
| D5  | Default reminders are optional and off by default; students can opt in via their profile.                                                                             | Respects user choice and avoids unwanted emails.                                                                                             |
| D6  | Overlapping classes warn but do not block.                                                                                                                            | Real timetables contain clashes; blocking would stop accurate recording.                                                                     |
| D7  | No email verification in Phase 1.                                                                                                                                     | Reduces onboarding friction. Accepted risk: reminders could be sent to a mistyped email.                                                     |
| D8  | Account deletion is a soft delete.                                                                                                                                    | Allows recovery and auditing later. Restoration and purge are deferred.                                                                      |
| D9  | No rate limiting in Phase 1.                                                                                                                                          | Scope reduction. Accepted security risk to be addressed before a broad public launch.                                                        |
| D10 | Mobile-first design.                                                                                                                                                  | Target users primarily use smartphones on mobile data.                                                                                       |
| D11 | Onboarding uses a skippable 3-step setup, rapid class entry, quick-add tasks, and a dashboard checklist.                                                              | Gets students to value quickly without demanding a full timetable up front.                                                                  |
| D12 | Phase timelines removed.                                                                                                                                              | Phases are sequenced by priority, not calendar dates.                                                                                        |
| D13 | The previous Vite/React scaffold was removed; the stack will be proposed fresh.                                                                                       | Start clean; choose the stack deliberately against these requirements.                                                                       |
| D14 | Stack: Next.js (TypeScript) + PostgreSQL + Drizzle + Better Auth + Tailwind + Resend, with a separate reminder worker. Details in [`tech-stack.md`](./tech-stack.md). | Single full-stack codebase; server rendering suits mobile-first users; Postgres supports the soft-delete and duplicate-proof reminder rules. |

| D15 | Auth tables follow Better Auth's shape: password hash in `accounts.password`, reset tokens (hashed) in `verifications`, sessions in `sessions`. Replaces the proposed `users.password_hash` and Password Reset Token table. | Use the library's tested model instead of a parallel one. Scope requirements (hashed, single-use, expiring tokens) are still met. |
| D16 | Soft delete frees the email by moving it to `deleted_email` and writing a unique placeholder into `email`, instead of a partial unique index. | Better Auth looks users up by email. With a partial index, a deleted account would still be found and block re-registration. |
| D17 | Ownership is enforced by composite foreign keys on `(id, user_id)` for courses, tasks and reminders. | Data isolation holds even if application code has a bug (Section 4). |

| D18 | Email is sent over SMTP with nodemailer: Mailpit in development, Resend's SMTP endpoint in production. Templates are plain TypeScript functions (HTML + text) with escaped user content. React Email is deferred. | One dependency and one code path for every environment. Resend stays the provider without its SDK. |
| D19 | Better Auth's built-in rate limiter is left at its default (on in production only, in memory). No custom rate limiting is built (D9 still applies). | It comes free with the library and adds no Phase 1 work. It isn't relied on as the brute-force defence promised for later. |
| D20 | Course name on the class form: a name matching another of the student's courses (case-insensitive) moves the class to that course; any other name while editing renames the class's current course everywhere. A blank course code keeps an existing course's code, except when editing that course's own class, where blank clears it. Edited classes are clash-checked again. | Implements "editing a course name or code from the class form updates it everywhere" without a course screen, while still letting a class be moved to an existing course. |
| D21 | Tasks: a blank due time means 23:59. Reminders are configured and stored with the task in step 5 (sending is step 7). Saving a task replaces its unsent reminders with the ones on the form; sent reminders are kept as history. Reopening a completed task restores its cancelled reminders that are still in the future. A pre-filled default reminder that would already be in the past (e.g. "1 day before" on a task due in two hours) is dropped silently; a reminder the student chose shows the "already passed" error. | Keeps quick add to two fields, makes due-date changes recalculate preset reminders without extra logic, and stops a profile preference from blocking quick capture. |
| D22 | Reminder delivery: failed emails are retried at most 3 times, at least 5 minutes apart; reminders stuck in `processing` for 10 minutes are recovered. Email is at-least-once (a crash between sending and recording can repeat one email); the in-app notification is exactly-once (unique `reminder_id`). With email reminders off, the reminder is marked `sent` once the in-app notification exists. | Never losing a reminder matters more to students than a rare duplicate email; the retry delay avoids hammering a failing mail provider. |
| D23 | Onboarding: term dates from step 1 are passed to step 2 in the URL rather than stored (no Term entity, D2); after the first class, the most recently saved class supplies them. The default-reminder prompt in step 3 starts at "No default reminder" (D5: defaults are opt-in). Skipping setup and finishing it are recorded the same way. The checklist is shown until all three items are done or it is dismissed, whether or not setup was skipped. | Avoids new tables and keeps reminders opt-in, while every skipped step remains reachable from the checklist. |

## Open Items (to resolve before or during Phase 1)

- Hosting provider, budget, sending domain, and email provider confirmation (see `tech-stack.md`, Section 8).
- Retention policy for soft-deleted accounts (how long data is kept before a future purge).
- Exact reminder worker interval and acceptable delivery delay (proposed: run every minute; deliver within 5 minutes).
- Privacy notice content, given that user email addresses and academic data are stored.

---

**END OF PROJECT SCOPE DOCUMENT**
