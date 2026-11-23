import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { notifications, reminders, users } from "@/db/schema";
import type { EmailMessage } from "@/server/email/send-email";
import {
  claimDueReminders,
  MAX_ATTEMPTS,
  RETRY_AFTER_MS,
  runReminderBatch,
  STUCK_AFTER_MS,
} from "@/server/reminders/reminder-processor";
import {
  countUnread,
  listNotifications,
  markAllRead,
  markRead,
} from "@/server/notifications/notification-service";
import { setTaskCompleted } from "@/server/tasks/task-service";
import { createCourse, createTask, createUser, withRollback, type TestDb } from "./db";

// Fixed times far in the past, so real reminders in the database are never due.
const NOW = new Date("2001-03-01T12:00:00Z");
const later = (ms: number) => new Date(NOW.getTime() + ms);

function fakeMailer({ failures = 0 } = {}) {
  const sent: EmailMessage[] = [];
  let remainingFailures = failures;
  return {
    sent,
    sendEmail: async (message: EmailMessage) => {
      if (remainingFailures > 0) {
        remainingFailures--;
        throw new Error("SMTP unavailable");
      }
      sent.push(message);
    },
  };
}

async function setup(db: TestDb, userOverrides: Partial<typeof users.$inferInsert> = {}) {
  const user = await createUser(db, {
    name: "Ama Mensah",
    timezone: "Africa/Lagos",
    emailRemindersEnabled: true,
    ...userOverrides,
  });
  const course = await createCourse(db, user.id, { name: "Statistics", code: null });
  const task = await createTask(db, user.id, {
    title: "Mid-semester <exam>",
    type: "examination",
    courseId: course.id,
    dueAt: new Date("2001-03-02T08:00:00Z"),
  });
  const [reminder] = await db
    .insert(reminders)
    .values({
      userId: user.id,
      taskId: task.id,
      remindAt: new Date("2001-03-01T08:00:00Z"),
      offsetMinutes: 1440,
    })
    .returning();
  return { user, task, reminder };
}

const reminderRow = async (db: TestDb, id: string) =>
  (await db.select().from(reminders).where(eq(reminders.id, id)))[0];

const deps = (db: TestDb, mailer: ReturnType<typeof fakeMailer>, at = NOW) => ({
  db,
  sendEmail: mailer.sendEmail,
  appBaseUrl: "https://app.example",
  now: () => at,
});

describe("reminder processing", () => {
  it("creates a notification and sends one email for a due reminder", () =>
    withRollback(async ({ db }) => {
      const { user, task, reminder } = await setup(db);
      const mailer = fakeMailer();

      const summary = await runReminderBatch(deps(db, mailer));
      expect(summary).toMatchObject({ sent: 1, retry: 0, failed: 0 });

      expect(await reminderRow(db, reminder.id)).toMatchObject({
        status: "sent",
        sentAt: NOW,
        attempts: 1,
      });
      const { items } = await listNotifications(db, user.id, 1);
      expect(items).toEqual([
        expect.objectContaining({
          title: "Mid-semester <exam>",
          message: "Exam · Statistics · Starts Fri, 2 Mar 2001, 09:00",
          relatedTaskId: task.id,
          isRead: false,
        }),
      ]);

      expect(mailer.sent).toHaveLength(1);
      const [email] = mailer.sent;
      expect(email.to).toBe(user.email);
      expect(email.subject).toBe("Reminder: Mid-semester <exam> (starts Fri, 2 Mar 2001, 09:00)");
      expect(email.text).toContain(`https://app.example/tasks/${task.id}`);
      expect(email.html).toContain("Mid-semester &lt;exam&gt;");
      expect(email.html).not.toContain("<exam>");

      // Running again sends nothing more.
      expect(await runReminderBatch(deps(db, mailer))).toMatchObject({ sent: 0 });
      expect(mailer.sent).toHaveLength(1);
    }));

  it("ignores reminders that are not due yet", () =>
    withRollback(async ({ db }) => {
      const { reminder } = await setup(db);
      const mailer = fakeMailer();
      await runReminderBatch(deps(db, mailer, new Date("2001-03-01T07:59:00Z")));
      expect((await reminderRow(db, reminder.id)).status).toBe("pending");
    }));

  it("creates only the in-app notification when email reminders are off", () =>
    withRollback(async ({ db }) => {
      const { user, reminder } = await setup(db, { emailRemindersEnabled: false });
      const mailer = fakeMailer();
      await runReminderBatch(deps(db, mailer));
      expect(mailer.sent).toEqual([]);
      expect((await reminderRow(db, reminder.id)).status).toBe("sent");
      expect(await countUnread(db, user.id)).toBe(1);
    }));

  it("cancels reminders for completed tasks and deleted accounts", () =>
    withRollback(async ({ db }) => {
      const completed = await setup(db);
      await setTaskCompleted(db, completed.user.id, completed.task.id, true, NOW);
      // Completing cancels pending reminders; one already claimed is cancelled by the worker.
      await db
        .update(reminders)
        .set({ status: "pending" })
        .where(eq(reminders.id, completed.reminder.id));

      const deleted = await setup(db);
      await db
        .update(users)
        .set({ deletedAt: NOW, deletedEmail: deleted.user.email })
        .where(eq(users.id, deleted.user.id));

      const mailer = fakeMailer();
      const summary = await runReminderBatch(deps(db, mailer));
      expect(summary).toMatchObject({ cancelled: 2, sent: 0 });
      expect(mailer.sent).toEqual([]);
      expect(await countUnread(db, completed.user.id)).toBe(0);
    }));

  it("retries a failed email after a delay, then marks it failed, with one notification", () =>
    withRollback(async ({ db }) => {
      const { user, reminder } = await setup(db);
      const mailer = fakeMailer({ failures: MAX_ATTEMPTS });

      for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
        const at = later((attempt - 1) * RETRY_AFTER_MS);
        const summary = await runReminderBatch(deps(db, mailer, at));
        const row = await reminderRow(db, reminder.id);
        expect(row.attempts).toBe(attempt);
        if (attempt < MAX_ATTEMPTS) {
          expect(summary.retry).toBe(1);
          expect(row.status).toBe("pending");
          // Not retried again before the delay has passed.
          await runReminderBatch(deps(db, mailer, later((attempt - 1) * RETRY_AFTER_MS + 1000)));
          expect((await reminderRow(db, reminder.id)).attempts).toBe(attempt);
        } else {
          expect(summary.failed).toBe(1);
          expect(row).toMatchObject({ status: "failed", lastError: "SMTP unavailable" });
        }
      }
      expect(mailer.sent).toEqual([]);
      expect((await listNotifications(db, user.id, 1)).total).toBe(1);
    }));

  it("claims each reminder only once", () =>
    withRollback(async ({ db }) => {
      const { reminder } = await setup(db);
      expect(await claimDueReminders(db, NOW)).toEqual([reminder.id]);
      expect(await claimDueReminders(db, NOW)).toEqual([]);
    }));

  it("recovers reminders left processing by a crashed worker", () =>
    withRollback(async ({ db }) => {
      const { reminder } = await setup(db);
      await claimDueReminders(db, NOW); // claimed, then the worker "crashes"
      const mailer = fakeMailer();

      await runReminderBatch(deps(db, mailer, later(STUCK_AFTER_MS - 1000)));
      expect((await reminderRow(db, reminder.id)).status).toBe("processing");

      const summary = await runReminderBatch(deps(db, mailer, later(STUCK_AFTER_MS + 1000)));
      expect(summary).toMatchObject({ recovered: 1, sent: 1 });
      expect(mailer.sent).toHaveLength(1);
    }));
});

describe("notification history", () => {
  it("pages newest first and marks read for the owner only", () =>
    withRollback(async ({ db }) => {
      const owner = await createUser(db);
      const other = await createUser(db);
      for (let i = 1; i <= 3; i++) {
        await db.insert(notifications).values({
          userId: owner.id,
          title: `Task ${i}`,
          message: "Assignment",
          createdAt: later(i * 60_000),
        });
      }

      const first = await listNotifications(db, owner.id, 1, 2);
      expect(first).toMatchObject({ total: 3, pages: 2 });
      expect(first.items.map((n) => n.title)).toEqual(["Task 3", "Task 2"]);
      expect((await listNotifications(db, owner.id, 2, 2)).items.map((n) => n.title)).toEqual([
        "Task 1",
      ]);

      const [newest] = first.items;
      expect(await markRead(db, other.id, newest.id)).toEqual({
        found: false,
        relatedTaskId: null,
      });
      expect(await countUnread(db, owner.id)).toBe(3);
      expect(await markRead(db, owner.id, newest.id)).toMatchObject({ found: true });
      expect(await countUnread(db, owner.id)).toBe(2);
      expect(await markAllRead(db, owner.id)).toBe(2);
      expect(await countUnread(db, owner.id)).toBe(0);
    }));
});
