import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { academicTasks, notifications, reminders } from "@/db/schema";
import { createTask, createUser, expectDbError, withRollback, type TestDb } from "./db";

const DUE = new Date("2027-03-01T17:00:00Z");
const ONE_DAY_BEFORE = new Date("2027-02-28T17:00:00Z");

async function createReminder(
  db: TestDb,
  userId: string,
  taskId: string,
  remindAt = ONE_DAY_BEFORE,
) {
  const [reminder] = await db
    .insert(reminders)
    .values({ userId, taskId, remindAt, offsetMinutes: 1440 })
    .returning();
  return reminder;
}

describe("reminders table", () => {
  it("defaults to pending with zero attempts", () =>
    withRollback(async ({ db }) => {
      const user = await createUser(db);
      const task = await createTask(db, user.id, { dueAt: DUE });
      const reminder = await createReminder(db, user.id, task.id);
      expect(reminder.status).toBe("pending");
      expect(reminder.attempts).toBe(0);
    }));

  it("rejects a duplicate reminder for the same task and time", () =>
    withRollback(async ({ db, client }) => {
      const user = await createUser(db);
      const task = await createTask(db, user.id, { dueAt: DUE });
      await createReminder(db, user.id, task.id);
      const error = await expectDbError(client, () => createReminder(db, user.id, task.id));
      expect(error.constraint).toBe("reminders_task_remind_at_unique");
    }));

  it("prevents a reminder from referencing another user's task", () =>
    withRollback(async ({ db, client }) => {
      const ama = await createUser(db);
      const kofi = await createUser(db, { name: "Kofi Boateng" });
      const kofisTask = await createTask(db, kofi.id, { dueAt: DUE });
      const error = await expectDbError(client, () => createReminder(db, ama.id, kofisTask.id));
      expect(error.constraint).toBe("reminders_task_owner_fk");
    }));

  it("requires sent_at when marked sent", () =>
    withRollback(async ({ db, client }) => {
      const user = await createUser(db);
      const task = await createTask(db, user.id, { dueAt: DUE });
      const reminder = await createReminder(db, user.id, task.id);
      const error = await expectDbError(client, () =>
        db.update(reminders).set({ status: "sent" }).where(eq(reminders.id, reminder.id)),
      );
      expect(error.constraint).toBe("reminders_sent_has_sent_at");
    }));
});

describe("notifications table", () => {
  it("allows at most one notification per reminder", () =>
    withRollback(async ({ db, client }) => {
      const user = await createUser(db);
      const task = await createTask(db, user.id, { dueAt: DUE });
      const reminder = await createReminder(db, user.id, task.id);
      const notification = {
        userId: user.id,
        reminderId: reminder.id,
        relatedTaskId: task.id,
        title: "Assignment due tomorrow",
        message: "Data structures assignment is due on 1 March at 17:00.",
      };

      await db.insert(notifications).values(notification);
      const error = await expectDbError(client, () =>
        db.insert(notifications).values(notification),
      );
      expect(error.constraint).toBe("notifications_reminder_id_unique");
    }));

  it("keeps notification history when its task is deleted", () =>
    withRollback(async ({ db }) => {
      const user = await createUser(db);
      const task = await createTask(db, user.id, { dueAt: DUE });
      const reminder = await createReminder(db, user.id, task.id);
      const [notification] = await db
        .insert(notifications)
        .values({
          userId: user.id,
          reminderId: reminder.id,
          relatedTaskId: task.id,
          title: "Assignment due tomorrow",
          message: "Data structures assignment is due on 1 March at 17:00.",
        })
        .returning();

      await db.delete(academicTasks).where(eq(academicTasks.id, task.id));

      // Reminders are deleted with the task…
      expect(await db.select().from(reminders).where(eq(reminders.taskId, task.id))).toHaveLength(
        0,
      );
      // …but the notification remains, unlinked.
      const [kept] = await db
        .select()
        .from(notifications)
        .where(eq(notifications.id, notification.id));
      expect(kept).toMatchObject({ relatedTaskId: null, reminderId: null, isRead: false });
    }));
});
