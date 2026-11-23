import { and, asc, eq, inArray, isNull, lt, lte, or, sql } from "drizzle-orm";
import { academicTasks, courses, notifications, reminders, users } from "@/db/schema";
import type { DbExecutor } from "@/db/types";
import { formatInstant } from "@/lib/dates";
import { TASK_TYPE_META } from "@/lib/task-display";
import type { EmailMessage } from "@/server/email/send-email";
import { taskReminderEmail } from "@/server/email/templates";

/**
 * Reminder delivery (PROJECT_SCOPE.md Feature 5), run by the worker in
 * src/worker/reminders.ts. Database access and email sending are passed in, so
 * the same code runs in the worker and in integration tests.
 *
 * Duplicate prevention:
 * - due reminders are claimed atomically (pending → processing, FOR UPDATE
 *   SKIP LOCKED), so concurrent workers never pick the same reminder;
 * - notifications.reminder_id is unique, so a retried reminder never creates a
 *   second in-app notification;
 * - only an email failure sends a reminder back to pending (up to MAX_ATTEMPTS).
 *
 * Delivery is at-least-once for email: if the process dies after the email is
 * sent but before the reminder is marked sent, recovery retries it.
 */

export const MAX_ATTEMPTS = 3;
export const BATCH_SIZE = 50;
/** A reminder still "processing" after this long is assumed abandoned by a crashed worker. */
export const STUCK_AFTER_MS = 10 * 60_000;
/** Minimum wait before retrying a reminder whose email failed. */
export const RETRY_AFTER_MS = 5 * 60_000;

export type ReminderDeps = {
  db: DbExecutor;
  sendEmail: (message: EmailMessage) => Promise<void>;
  appBaseUrl: string;
  now?: () => Date;
};

export type ReminderOutcome = "sent" | "retry" | "failed" | "cancelled" | "skipped";

export type BatchSummary = Record<ReminderOutcome, number> & { recovered: number };

/** Claims up to `limit` due reminders, marking them processing. */
export async function claimDueReminders(
  db: DbExecutor,
  now: Date,
  limit = BATCH_SIZE,
): Promise<string[]> {
  return db.transaction(async (tx) => {
    const due = await tx
      .select({ id: reminders.id })
      .from(reminders)
      .where(
        and(
          eq(reminders.status, "pending"),
          lte(reminders.remindAt, now),
          // A failed attempt keeps its time here; wait before retrying it.
          or(
            isNull(reminders.processingStartedAt),
            lte(reminders.processingStartedAt, new Date(now.getTime() - RETRY_AFTER_MS)),
          ),
        ),
      )
      .orderBy(asc(reminders.remindAt))
      .limit(limit)
      .for("update", { skipLocked: true });
    if (due.length === 0) return [];

    const claimed = await tx
      .update(reminders)
      .set({
        status: "processing",
        processingStartedAt: now,
        attempts: sql`${reminders.attempts} + 1`,
      })
      .where(
        inArray(
          reminders.id,
          due.map((row) => row.id),
        ),
      )
      .returning({ id: reminders.id });
    return claimed.map((row) => row.id);
  });
}

/**
 * Returns reminders abandoned in "processing" (worker crash) to pending, or
 * marks them failed once they have used all their attempts.
 */
export async function recoverStuckReminders(db: DbExecutor, now: Date): Promise<number> {
  const recovered = await db
    .update(reminders)
    .set({
      status: sql`case when ${reminders.attempts} >= ${MAX_ATTEMPTS} then 'failed'::reminder_status else 'pending'::reminder_status end`,
      processingStartedAt: null,
      lastError: "Recovered after the worker stopped while processing",
    })
    .where(
      and(
        eq(reminders.status, "processing"),
        lt(reminders.processingStartedAt, new Date(now.getTime() - STUCK_AFTER_MS)),
      ),
    )
    .returning({ id: reminders.id });
  return recovered.length;
}

/** Delivers one claimed reminder: in-app notification, then email if enabled. */
export async function processReminder(
  deps: ReminderDeps,
  reminderId: string,
): Promise<ReminderOutcome> {
  const { db } = deps;
  const now = deps.now?.() ?? new Date();

  const [row] = await db
    .select({
      attempts: reminders.attempts,
      status: reminders.status,
      taskId: academicTasks.id,
      taskTitle: academicTasks.title,
      taskType: academicTasks.type,
      taskStatus: academicTasks.status,
      dueAt: academicTasks.dueAt,
      courseName: courses.name,
      userId: users.id,
      userName: users.name,
      email: users.email,
      timezone: users.timezone,
      emailRemindersEnabled: users.emailRemindersEnabled,
      deletedAt: users.deletedAt,
    })
    .from(reminders)
    .innerJoin(academicTasks, eq(academicTasks.id, reminders.taskId))
    .innerJoin(users, eq(users.id, reminders.userId))
    .leftJoin(courses, eq(courses.id, academicTasks.courseId))
    .where(eq(reminders.id, reminderId));

  // Deleted with its task since it was claimed, or no longer ours to process.
  if (!row || row.status !== "processing") return "skipped";

  // Scope: never send reminders for completed tasks or deleted accounts.
  if (row.taskStatus === "completed" || row.deletedAt !== null) {
    await finish(db, reminderId, { status: "cancelled" });
    return "cancelled";
  }

  const meta = TASK_TYPE_META[row.taskType];
  const dueVerb = row.taskType === "test" || row.taskType === "examination" ? "Starts" : "Due";
  const dueText = formatInstant(row.dueAt, row.timezone);
  const taskUrl = new URL(`/tasks/${row.taskId}`, deps.appBaseUrl).toString();

  // At most one notification per reminder, even when the email is retried.
  await db
    .insert(notifications)
    .values({
      userId: row.userId,
      reminderId,
      relatedTaskId: row.taskId,
      type: "task_reminder",
      title: row.taskTitle,
      message: [meta.label, row.courseName, `${dueVerb} ${dueText}`].filter(Boolean).join(" · "),
    })
    .onConflictDoNothing({ target: notifications.reminderId });

  if (!row.emailRemindersEnabled) {
    await finish(db, reminderId, { status: "sent", sentAt: now });
    return "sent";
  }

  try {
    await deps.sendEmail(
      taskReminderEmail({
        to: row.email,
        name: row.userName,
        taskTitle: row.taskTitle,
        typeLabel: meta.label,
        courseName: row.courseName,
        dueVerb,
        dueText,
        taskUrl,
        profileUrl: new URL("/profile", deps.appBaseUrl).toString(),
      }),
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const outOfAttempts = row.attempts >= MAX_ATTEMPTS;
    await finish(db, reminderId, {
      status: outOfAttempts ? "failed" : "pending",
      lastError: message.slice(0, 1000),
      // Kept on a retry so the next claim waits RETRY_AFTER_MS.
      processingStartedAt: outOfAttempts ? null : now,
    });
    return outOfAttempts ? "failed" : "retry";
  }

  await finish(db, reminderId, { status: "sent", sentAt: now, lastError: null });
  return "sent";
}

/** Recovers stuck reminders, then claims and processes due ones until none are left. */
export async function runReminderBatch(deps: ReminderDeps): Promise<BatchSummary> {
  const now = deps.now?.() ?? new Date();
  const summary: BatchSummary = {
    sent: 0,
    retry: 0,
    failed: 0,
    cancelled: 0,
    skipped: 0,
    recovered: await recoverStuckReminders(deps.db, now),
  };

  // Reminders sent back to pending for a retry wait RETRY_AFTER_MS, so they
  // aren't claimed again in this run.
  for (;;) {
    const claimed = await claimDueReminders(deps.db, now);
    if (claimed.length === 0) break;
    for (const id of claimed) {
      try {
        summary[await processReminder(deps, id)]++;
      } catch (error) {
        // Left in "processing"; recovered after STUCK_AFTER_MS.
        console.error(`Reminder ${id} could not be processed`, error);
        summary.skipped++;
      }
    }
    if (claimed.length < BATCH_SIZE) break;
  }
  return summary;
}

async function finish(
  db: DbExecutor,
  reminderId: string,
  update: Partial<typeof reminders.$inferInsert>,
) {
  await db
    .update(reminders)
    .set({ processingStartedAt: null, ...update })
    .where(and(eq(reminders.id, reminderId), eq(reminders.status, "processing")));
}
