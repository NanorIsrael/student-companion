# Technology Stack

**Project:** Student Academic Management Platform  
**Applies to:** Phase 1 (MVP), as defined in [`PROJECT_SCOPE.md`](./PROJECT_SCOPE.md)  
**Status:** Approved: Next.js full-stack TypeScript. Hosting and budget not yet confirmed (see Open Decisions).

---

## 1. Summary

A single **Next.js (TypeScript)** application backed by **PostgreSQL**, plus a small **reminder worker** process for email reminders.

```
┌──────────────────────────────┐      ┌──────────────────────┐
│  Next.js app (web)           │      │  Reminder worker     │
│  - Server components         │      │  (Node process)      │
│  - Server actions / routes   │      │  - runs every minute │
│  - Better Auth               │      │  - claims due        │
│  - Tailwind UI (mobile-first)│      │    reminders         │
└──────────────┬───────────────┘      └──────────┬───────────┘
               │  Drizzle ORM                    │  Drizzle ORM
               ▼                                 ▼
        ┌─────────────────────────────────────────────┐
        │              PostgreSQL                     │
        └─────────────────────────────────────────────┘
                                                 │
                                                 ▼
                                      ┌──────────────────────┐
                                      │  Resend (email)      │
                                      └──────────────────────┘
```

---

## 2. Stack

| Layer                    | Choice                                                                                                     | Rationale                                                                                                                                                                                                    |
| ------------------------ | ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Language                 | **TypeScript** (strict mode)                                                                               | One language across client and server; shared types and validation schemas.                                                                                                                                  |
| Framework                | **Next.js** (App Router, React Server Components, Server Actions)                                          | Server rendering keeps client JavaScript small for users on mobile data; large ecosystem; no separate API service to maintain.                                                                               |
| Database                 | **PostgreSQL**                                                                                             | Supports the scope's data rules: composite foreign keys (per-user ownership), case-insensitive unique course names, check constraints, and `FOR UPDATE SKIP LOCKED` for duplicate-proof reminder processing. |
| ORM / migrations         | **Drizzle ORM** + **drizzle-kit**                                                                          | Lightweight and SQL-like; expresses partial indexes and check constraints; versioned SQL migrations.                                                                                                         |
| Authentication           | **Better Auth** (email and password, database sessions, password reset)                                    | Tested handling of password hashing, secure cookies, and reset tokens. Custom hooks enforce soft-delete rules.                                                                                               |
| Validation               | **Zod**                                                                                                    | One schema validated on both client and server, as Section 12.4 of the scope requires.                                                                                                                       |
| Forms                    | Native forms + Server Actions; **React Hook Form** only where client interactivity requires it             | Fewer dependencies; forms still work before JavaScript loads.                                                                                                                                                |
| Styling                  | **Tailwind CSS**                                                                                           | Mobile-first utilities; small CSS output; consistent spacing and typography.                                                                                                                                 |
| UI primitives            | Accessible headless components (e.g. **Radix UI** primitives) only where needed: dialog, popover, combobox | Keyboard and screen-reader accessibility toward WCAG 2.1 AA without a heavy component library.                                                                                                               |
| Calendar                 | **Custom-built** month, week, and mobile agenda views                                                      | Full calendar libraries are heavy and poorly suited to 360px screens; the required views are simple.                                                                                                         |
| Date / time              | **date-fns** + **@date-fns/tz**                                                                            | Small, tree-shakeable; converts between UTC instants and the user's IANA time zone.                                                                                                                          |
| Email                    | **nodemailer** over SMTP: **Mailpit** (development) / **Resend SMTP** (production)                         | One code path for every environment; Resend remains the provider. Templates are typed functions producing HTML + text (React Email deferred, scope D18).                                                     |
| Reminder worker          | Separate **Node.js** process (same codebase) polling every minute                                          | Claims due reminders atomically (`pending` → `processing` with `SKIP LOCKED`), sends email, creates the in-app notification, and records the result. No queue infrastructure needed.                         |
| Unit / integration tests | **Vitest**                                                                                                 | Fast; covers business logic (overdue derivation, recurrence, overlaps, reminders, time zones, data isolation).                                                                                               |
| End-to-end tests         | **Playwright**                                                                                             | Core workflows, including a mobile viewport.                                                                                                                                                                 |
| Linting / formatting     | **ESLint** + **Prettier**                                                                                  | Consistent code style.                                                                                                                                                                                       |
| Local development        | **Docker Compose** (PostgreSQL + **Mailpit**)                                                              | One-command local setup; Mailpit catches outgoing email locally.                                                                                                                                             |
| Package manager          | **pnpm**                                                                                                   | Fast and disk-efficient; strict dependency resolution.                                                                                                                                                       |
| CI                       | **GitHub Actions**                                                                                         | Lint, type-check, unit tests, and end-to-end tests on every push and pull request.                                                                                                                           |
| Hosting (proposed)       | **Railway**: web service + worker service + managed PostgreSQL, EU West region                             | Supports an always-on worker; EU West has the lowest latency to West Africa among available regions. Estimated cost: about $5–10/month.                                                                      |

Exact package versions will be pinned in `package.json` at project initialization, using current stable releases.

---

## 3. Key Implementation Notes

### 3.1 Authentication and soft delete

- Better Auth handles registration, login, logout, sessions, and password reset.
- A hook rejects sign-in for users where `deleted_at` is not null.
- Account deletion sets `deleted_at`, revokes all sessions, and cancels pending reminders.
- Account deletion also moves the email to `deleted_email` and writes a unique placeholder into `email`. A plain unique index then lets the address be registered again, and Better Auth never finds the deleted account (scope D16).
- Better Auth config: `advanced.database.generateId: "uuid"` (Postgres generates UUIDs), `verification.storeIdentifier: "hashed"`, and the Drizzle adapter mapped to the `users`, `sessions`, `accounts` and `verifications` tables in `src/db/schema/auth.ts`.

### 3.2 Data access

- All database access goes through a server-side data layer (`src/server/…`) that requires the authenticated `userId`. Pages and actions never query tables directly.
- Requests for another user's records return "not found".

### 3.3 Reminder worker

- Entry point: `src/worker/reminders.ts`, run as its own process (`pnpm worker`).
- Each tick:
  1. Select reminders where `status = 'pending' AND remind_at <= now()`, using `FOR UPDATE SKIP LOCKED`, and mark them `processing`.
  2. For each: create the in-app notification (unique on `reminder_id`), send the email if enabled, then mark `sent`. On failure, increment `attempts`; retry up to 3 times, then mark `failed`.
- Reminders left in `processing` after a crash are reset to `pending` after a timeout.

### 3.4 Time handling

- Instants (`due_at`, `remind_at`, timestamps) are stored as `timestamptz` in UTC.
- Class slots are stored as local `time` values plus `day_of_week`, and expanded into dates in the user's time zone.
- All formatting for the UI and emails uses the user's stored IANA time zone.

### 3.5 Mobile-first performance

- Default to Server Components; add `"use client"` only for interactive pieces (quick-add form, calendar navigation, combobox).
- Check bundle size before adding any client-side dependency.

---

## 4. Proposed Project Structure

```
student-companion/
├── src/
│   ├── app/                 # Next.js routes (App Router)
│   │   ├── (auth)/          # login, register, reset password
│   │   ├── (app)/           # dashboard, timetable, tasks, calendar, notifications, profile
│   │   └── api/             # auth handler and any route handlers
│   ├── components/          # reusable UI components
│   ├── server/              # data access + business logic (user-scoped)
│   ├── db/                  # Drizzle schema, migrations, client
│   ├── lib/                 # shared utilities (dates, validation schemas)
│   ├── emails/              # React Email templates
│   └── worker/              # reminder worker entry point
├── tests/
│   ├── unit/
│   └── e2e/
├── docker-compose.yml       # Postgres + Mailpit
├── .env.example
├── PROJECT_SCOPE.md
├── tech-stack.md
└── README.md
```

---

## 5. Environment Variables

| Variable                     | Purpose                                                                        |
| ---------------------------- | ------------------------------------------------------------------------------ |
| `DATABASE_URL`               | PostgreSQL connection string                                                   |
| `APP_BASE_URL`               | Public URL used in email links and as Better Auth's base URL                   |
| `BETTER_AUTH_SECRET`         | Session/token signing secret (32+ characters)                                  |
| `EMAIL_FROM`                 | Sender, e.g. `Student Companion <reminders@yourdomain.com>`                    |
| `SMTP_HOST`, `SMTP_PORT`     | Mailpit (`localhost:1025`) in development; `smtp.resend.com:465` in production |
| `SMTP_SECURE`                | `true` for implicit TLS (port 465)                                             |
| `SMTP_USER`, `SMTP_PASSWORD` | Empty for Mailpit; `resend` / Resend API key in production                     |
| `REMINDER_POLL_INTERVAL_MS`  | Worker interval (default `60000`, added in the reminders step)                 |

---

## 6. Alternatives Considered

| Option                  | Strengths                                                          | Reason not chosen                                                                                                 |
| ----------------------- | ------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------- |
| Django + HTMX           | Built-in auth, password reset, migrations, admin; very light pages | Interactive calendar and quick-add are harder; second language if the team prefers JavaScript.                    |
| SvelteKit               | Smallest client bundles                                            | Smaller ecosystem; less reliable AI-assisted development.                                                         |
| React SPA + Express API | Familiar; clear separation                                         | Two codebases, CORS, and token handling; more moving parts than the MVP needs.                                    |
| Vercel + Supabase       | Generous free tiers; fast setup                                    | Minute-level scheduling needs workarounds; Supabase Auth makes the soft-delete rules harder; more vendor lock-in. |

---

## 7. Risks and Mitigations

| Risk                                      | Mitigation                                                                                                                                                                                      |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Reminder emails land in spam              | Use a custom domain with SPF and DKIM configured for Resend. **A domain is required before launch.**                                                                                            |
| Better Auth customization for soft delete | The schema already avoids partial indexes (email placeholder on delete). Verify the sign-in hook and email lowercasing in the auth step. Fallback: a small hand-written session implementation. |
| Time zone and recurrence bugs             | Write unit tests for conversion and recurrence expansion before building the UI.                                                                                                                |
| Worker downtime delays reminders          | Deploy the worker as a separate Railway service with restart-on-failure. Reminders left pending are picked up on the next run.                                                                  |
| No rate limiting in Phase 1               | Accepted risk per scope D9; revisit before a broad public launch.                                                                                                                               |
| Hosting cost (no free always-on worker)   | Fallback: Vercel + an external cron service calling a protected endpoint every minute (less reliable).                                                                                          |

---

## 8. Open Decisions

- [ ] Confirm hosting provider and monthly budget (proposed: Railway, about $5–10/month).
- [ ] Register or confirm a domain for sending email.
- [ ] Confirm Resend as the email provider.
