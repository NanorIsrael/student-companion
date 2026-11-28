# Deployment

Student Companion runs as **two processes from the same codebase**, sharing one PostgreSQL database:

| Process         | Command                         | Purpose                                                                                       |
| --------------- | ------------------------------- | --------------------------------------------------------------------------------------------- |
| Web app         | `pnpm build`, then `pnpm start` | Pages, server actions, auth (`/api/auth/*`), health check (`/api/health`)                     |
| Reminder worker | `pnpm worker`                   | Every `REMINDER_POLL_INTERVAL_MS`, sends due reminder emails and creates in-app notifications |

The hosting provider is not confirmed yet (`tech-stack.md`, Open Decisions). The proposal is **Railway**: a web service, a worker service and managed PostgreSQL in EU West. Any host that can run an always-on Node.js process works the same way.

## Requirements

- Node.js 22+ and pnpm 10 (`corepack enable pnpm`).
- PostgreSQL (development and CI use 17).
- An SMTP provider. The plan is Resend, sending from **a custom domain with SPF and DKIM set up**, so reminders don't land in spam.

## Environment variables

Set the same variables on **both** services (see `.env.example`):

| Variable                      | Production value                                                          |
| ----------------------------- | ------------------------------------------------------------------------- |
| `DATABASE_URL`                | The managed Postgres connection string                                    |
| `APP_BASE_URL`                | The public HTTPS URL, no trailing slash (used in email links and auth)    |
| `BETTER_AUTH_SECRET`          | 32+ random characters: `openssl rand -base64 32`. Never reuse the dev one |
| `EMAIL_FROM`                  | e.g. `Student Companion <reminders@yourdomain.com>` (a verified domain)   |
| `SMTP_HOST` / `SMTP_PORT`     | `smtp.resend.com` / `465`                                                 |
| `SMTP_SECURE`                 | `true`                                                                    |
| `SMTP_USER` / `SMTP_PASSWORD` | `resend` / your Resend API key                                            |
| `REMINDER_POLL_INTERVAL_MS`   | Optional, default `60000` (worker only)                                   |

The app checks these at startup and refuses to start if one is missing or invalid (`src/lib/env.ts`).

## Steps

1. **Database:** create it, then apply migrations before (or as part of) each release:

   ```bash
   pnpm install --frozen-lockfile
   pnpm db:migrate
   ```

   Migrations only ever add; never edit one that has already been applied (see README, "Database").

2. **Web service:**
   - Build command: `pnpm install --frozen-lockfile && pnpm build`
   - Start command: `pnpm db:migrate && pnpm start` (or run migrations as a separate release step)
   - Health check path: `/api/health` (returns `503` if the database is unreachable)
   - Serve it over HTTPS only. Better Auth marks session cookies `Secure` when `APP_BASE_URL` uses `https`.

3. **Worker service:**
   - Same repository and build, start command `pnpm worker`
   - Restart policy: always / on failure
   - One instance is enough. More instances are safe, because reminders are claimed with `FOR UPDATE SKIP LOCKED`, but they aren't needed at MVP scale.

`tsx` (runs the worker) and `drizzle-kit` (runs migrations) are regular dependencies, so they are still installed when a host prunes dev dependencies.

## How reminders are delivered

- Each poll claims due reminders (`pending` → `processing`), sends the email, creates the in-app notification and marks the reminder `sent`. All of this is idempotent.
- **Worker down:** nothing is lost. Overdue pending reminders are sent on the next poll after it restarts.
- **Email provider failing:** a reminder is retried up to 3 times, 5 minutes apart, then marked `failed`.
- **Worker crashes mid-send:** reminders stuck in `processing` for 10 minutes are recovered and retried.
- Email is **at least once**: a crash between sending and recording can repeat one email. The in-app notification is **exactly once**. Scope decision D22 explains why.
- No queue, cron or Redis is needed.

**If an always-on worker isn't available** (e.g. serverless-only hosting), `pnpm worker --once` processes due reminders once and exits. Run it from a scheduler every minute. This is less reliable and isn't the recommended setup.

## After deploying

- `GET /api/health` returns `{"status":"ok","database":"ok"}`.
- Register an account, add a task due in a few minutes with a custom reminder, and confirm the email arrives and a notification appears under the bell.
- Check the worker logs: each poll prints a summary when it processed anything.

## Backups and data

- Turn on automatic daily backups for the managed database.
- Deleting an account is a soft delete: the user can no longer sign in and gets no emails, but the rows stay (scope §3). Hard deletion and data export are out of scope for Phase 1.

## Known Phase 1 limits

- **No rate limiting** on login, registration or password reset. This is an accepted risk (scope §8). Add it at the proxy or host level before a wide launch.
- No error-reporting service is wired up. Errors are logged to stdout and pages show a reference id (`error.digest`) that matches the server log.
