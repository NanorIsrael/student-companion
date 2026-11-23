# Student Companion

A mobile-first web app that helps students organize class schedules, assignments, tests, exams and deadlines in one place, with email reminders.

- **Requirements:** [`PROJECT_SCOPE.md`](./PROJECT_SCOPE.md) (Phase 1 / MVP only)
- **Technology decisions:** [`tech-stack.md`](./tech-stack.md)

> **Status:** Step 9 of 10 done (project initialization, database schema, authentication, class schedules, tasks, calendar, reminders and notifications, dashboard, onboarding). Next: final testing, fixes and documentation (step 10). See Section 12.3 of the scope.

## Stack

Next.js (App Router, TypeScript) · PostgreSQL · Drizzle ORM · Tailwind CSS · Zod · Vitest · Playwright

## Prerequisites

- **Node.js 22+**
- **pnpm 10** — enable through Corepack (bundled with Node): `corepack enable pnpm`, or prefix commands with `corepack`, e.g. `corepack pnpm install`
- **Docker** with Docker Compose (for the local database and email catcher)

## Getting started

```bash
# 1. Install dependencies
pnpm install

# 2. Create your local environment file
cp .env.example .env

# 3. Start PostgreSQL and Mailpit
pnpm services:up

# 4. Apply database migrations
pnpm db:migrate

# 5. Start the dev server
pnpm dev
```

Open http://localhost:3000. Check the database connection at http://localhost:3000/api/health.

Mailpit (catches all outgoing email in development) runs at http://localhost:8025.

## Scripts

| Command                                   | What it does                                              |
| ----------------------------------------- | --------------------------------------------------------- |
| `pnpm dev`                                | Start the development server                              |
| `pnpm build` / `pnpm start`               | Production build / run it                                 |
| `pnpm lint`                               | ESLint                                                    |
| `pnpm format` / `pnpm format:check`       | Prettier (write / check)                                  |
| `pnpm typecheck`                          | TypeScript type-check                                     |
| `pnpm test` / `pnpm test:watch`           | Unit tests (Vitest)                                       |
| `pnpm test:integration`                   | Database integration tests (needs services + migrations)  |
| `pnpm test:e2e`                           | End-to-end tests (Playwright, mobile + desktop viewports) |
| `pnpm db:generate`                        | Generate a SQL migration from `src/db/schema.ts`          |
| `pnpm db:migrate`                         | Apply pending migrations                                  |
| `pnpm db:studio`                          | Browse the database in Drizzle Studio                     |
| `pnpm services:up` / `pnpm services:down` | Start / stop local Postgres and Mailpit                   |

The first time you run end-to-end tests, install the browser: `pnpm exec playwright install chromium`. Alternatively, use your installed Google Chrome with no download: `PLAYWRIGHT_CHANNEL=chrome pnpm test:e2e`. The tests need the local services running.

## Project structure

```
src/
  app/
    (app)/            # signed-in area: dashboard, timetable, tasks, calendar
    api/health/       # health check (app + database)
  components/         # shared UI (navigation, page header, empty state)
  db/
    schema/           # Drizzle tables: auth, academics, notifications, enums
    migrations/       # generated SQL migrations (commit these)
  lib/                # shared utilities: env, validation schemas, time zones
  server/             # server-only logic: auth, account service, email
  proxy.ts            # optimistic signed-out redirect
tests/
  unit/               # Vitest (no database)
  integration/        # Vitest against PostgreSQL (each test rolls back)
  e2e/                # Playwright
```

## Conventions

- **Mobile-first:** style for small screens first, then add `md:`/`lg:` overrides. The bottom tab bar is the primary navigation on phones.
- **Design tokens:** use the theme colors in `src/app/globals.css` (`bg-surface`, `text-muted`, `border-line`, `bg-primary`…) rather than raw colors.
- **Server first:** default to Server Components; add `"use client"` only for interactive pieces.
- **Environment variables:** declare and validate them in `src/lib/env.ts` and document them in `.env.example` (a unit test checks this).
- **Next.js version:** this project uses a recent Next.js with Cache Components enabled. See `AGENTS.md` and the docs bundled in `node_modules/next/dist/docs/`.

## Authentication

- **Better Auth** (email + password, database sessions), configured in `src/server/auth/auth.ts` and served at `/api/auth/*`.
- **Data Access Layer:** `requireUser()` / `getCurrentUser()` in `src/server/auth/session.ts`. Every page, server action and service that touches student data starts there. `src/proxy.ts` only does an optimistic redirect for signed-out visitors; it isn't the security boundary.
- With Cache Components, reading the session is request-time work, so components that call `requireUser()` must render inside `<Suspense>`.
- Password reset emails go to **Mailpit** in development: open http://localhost:8025 to click the link.
- **Account deletion is a soft delete** (`softDeleteAccount` in `src/server/account/account-service.ts`). It frees the email, ends all sessions, removes the password hash and cancels reminders.

## Class schedules

- Pages: `/timetable` (upcoming classes, weekly timetable, class list), `/timetable/new` (also `?from=<id>` to duplicate) and `/timetable/[id]/edit`.
- Logic: `src/server/classes/class-service.ts` (database), `src/lib/timetable.ts` (pure overlap and occurrence logic, shared with the calendar and dashboard later), `src/lib/validation/class-schedule.ts`.
- **Courses are implicit:** found by name (case-insensitive) or created from the class form, renamed from it (D20), and deleted once no class or task uses them.
- **Clashes warn, don't block:** the form lists the clashing classes and offers "Save anyway"; the timetable shows clashing classes side by side.
- Term dates (and, with "Save & add another", the venue) are pre-filled from the most recently saved class.
- Times are wall-clock times in the student's time zone; `day_of_week` is 0 = Monday … 6 = Sunday.

## Tasks

- Pages: `/tasks` (status tabs To do / Overdue / Done / All, type and course filters in the URL), `/tasks/new`, `/tasks/[id]` (details: the target for calendar entries and reminder links) and `/tasks/[id]/edit`. On phones a floating "Add task" button sits above the tab bar.
- **Quick add:** only a title and due date are required; a blank time means 23:59. Type, course, priority and notes sit under "More details".
- Logic: `src/server/tasks/task-service.ts`, `src/lib/validation/task.ts` (form shape, then UTC conversion and reminder rules), `src/lib/task-display.ts` (labels, overdue, type badges).
- **Times:** entered in the student's time zone and stored in UTC (`zonedTimeToUtc` in `src/lib/dates.ts`, DST-aware).
- **Reminders** (up to 3: presets or a custom time) are saved with the task. Saving replaces unsent reminders, so presets follow a changed due date; completing cancels them; reopening restores future ones. Sending them is step 7.
- Courses are shared with the timetable (`src/server/courses/course-service.ts`) and removed once no class or task uses them.

## Calendar

- `/calendar?view=day|week|month&date=YYYY-MM-DD`, rendered on the server from plain links (no client JavaScript). With no `view`, phones get the day agenda with a week strip and larger screens the week view.
- Logic: `src/lib/calendar.ts` (ranges, navigation, merging classes and tasks per day); classes are expanded from their weekly slots within their term dates, tasks are placed on the day they fall in the student's time zone.
- Entries show a label and icon (Class, Assignment, Test, Exam, …), not only a colour. Clashing classes sit side by side; month cells list tasks and a class count. Entries link to the task page or the class.

## Reminders and notifications

- **Run the worker** alongside the app: `pnpm worker` (polls every `REMINDER_POLL_INTERVAL_MS`, default 60 s). `pnpm worker --once` processes due reminders once and exits. In development, reminder emails land in Mailpit (http://localhost:8025).
- Logic: `src/server/reminders/reminder-processor.ts`; entry point `src/worker/reminders.ts` (runs with tsx and the `react-server` condition so `server-only` modules load).
- For each due reminder: claim it (`pending` → `processing`, `FOR UPDATE SKIP LOCKED`, so several workers are safe), create the in-app notification (unique per reminder), then send the email if the student has email reminders on.
- Failed emails are retried at most 3 times, at least 5 minutes apart, then marked `failed`. Reminders left `processing` by a crashed worker are recovered after 10 minutes. Email delivery is at-least-once: a crash between sending and recording can repeat one email.
- Reminders for completed tasks or deleted accounts are cancelled, never sent.
- `/notifications`: history newest first (20 per page), unread count on the bell in the header and sidebar, open (marks read and goes to the task) and "Mark all as read".

## Dashboard

- `/dashboard` (the home page) orders by urgency: **overdue** (highlighted), **due today**, then the **next 7 days**; beside them, today's remaining classes (the one in progress is marked) or the next class, and tasks completed in the last 7 days. Counts for overdue, to-do and unread notifications link to their lists; "Add task" and "Add class" are at the top.
- Logic: `src/lib/dashboard.ts` (pure rules) and `src/server/dashboard/dashboard-service.ts` (one call loads everything).

## Onboarding

- After registering, students go to `/welcome`, a skippable 3-step setup with its own focused layout ("Skip setup" on every step): **term dates** → **classes** (the class form in setup mode: "Save & add another" keeps venue and term dates, a mini-timetable shows what's been added, clash warnings inline) → **next deadline** (quick-add task plus an optional default reminder, also applied to that task).
- Term dates travel from step 1 to step 2 in the URL; after the first class, its dates carry over (no term table).
- Finishing or skipping sets `users.onboarding_completed_at`. The dashboard shows a checklist (add classes, add a task, set a default reminder) until every item is done or it is dismissed (`onboarding_checklist_dismissed_at`); a brand-new student sees it instead of empty lists.
- Logic: `src/server/onboarding/`; pages in `src/app/(setup)/welcome/`.

## Database

- Change tables in `src/db/schema/`, then run `pnpm db:generate` and commit the new file in `src/db/migrations/`. Never edit an applied migration; add a new one.
- Things Drizzle can't express go in a custom migration: `pnpm drizzle-kit generate --custom --name=<name>` (see `0002_defer_notification_reminder_fk.sql`).
- Every table that holds student data has a `user_id`. Courses, tasks and reminders use composite foreign keys so records can only reference data owned by the same user.
- `class_slots.day_of_week`: 0 = Monday … 6 = Sunday. Times are local to the user's time zone; instants are `timestamptz` (UTC).

## Continuous integration

GitHub Actions (`.github/workflows/ci.yml`) runs lint, format check, type-check, unit tests, migrations, database integration tests, a production build and the Playwright tests against a Postgres service container.
