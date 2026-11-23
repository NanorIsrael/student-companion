import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { courses, reminders } from "@/db/schema";
import type { TaskWrite } from "@/lib/validation/task";
import {
  CourseNotFoundError,
  countTasks,
  createTask,
  deleteTask,
  getTask,
  listTasks,
  listTasksDueBetween,
  setTaskCompleted,
  TaskNotFoundError,
  updateTask,
} from "@/server/tasks/task-service";
import { createCourse, createUser, withRollback, type TestDb } from "./db";

const NOW = new Date("2027-02-20T12:00:00Z");
const DUE = new Date("2027-03-01T17:00:00Z");
const hoursBefore = (date: Date, hours: number) => new Date(date.getTime() - hours * 3_600_000);

function input(overrides: Partial<TaskWrite> = {}): TaskWrite {
  return {
    title: "Data structures assignment",
    description: null,
    type: "assignment",
    priority: "medium",
    courseId: null,
    dueAt: DUE,
    reminders: [],
    ...overrides,
  };
}

async function reminderRows(db: TestDb, taskId: string) {
  return db
    .select({ remindAt: reminders.remindAt, status: reminders.status })
    .from(reminders)
    .where(eq(reminders.taskId, taskId))
    .orderBy(reminders.remindAt);
}

describe("task service", () => {
  it("creates a task with a course and reminders", () =>
    withRollback(async ({ db }) => {
      const user = await createUser(db);
      const course = await createCourse(db, user.id, { name: "Algorithms" });
      const id = await createTask(
        db,
        user.id,
        input({
          courseId: course.id,
          reminders: [{ remindAt: hoursBefore(DUE, 24), offsetMinutes: 1440 }],
        }),
      );

      expect(await getTask(db, user.id, id)).toMatchObject({
        title: "Data structures assignment",
        status: "pending",
        courseName: "Algorithms",
        reminders: [{ remindAt: hoursBefore(DUE, 24), offsetMinutes: 1440, status: "pending" }],
      });
    }));

  it("rejects another user's course", () =>
    withRollback(async ({ db }) => {
      const user = await createUser(db);
      const other = await createUser(db);
      const theirCourse = await createCourse(db, other.id);
      await expect(createTask(db, user.id, input({ courseId: theirCourse.id }))).rejects.toThrow(
        CourseNotFoundError,
      );
    }));

  it("replaces unsent reminders on edit but keeps sent ones", () =>
    withRollback(async ({ db }) => {
      const user = await createUser(db);
      const id = await createTask(
        db,
        user.id,
        input({
          reminders: [
            { remindAt: hoursBefore(DUE, 48), offsetMinutes: 2880 },
            { remindAt: hoursBefore(DUE, 24), offsetMinutes: 1440 },
          ],
        }),
      );
      // The worker already sent the 2-day reminder.
      await db
        .update(reminders)
        .set({ status: "sent", sentAt: NOW })
        .where(eq(reminders.offsetMinutes, 2880));

      // Due date moves a day later; the form recalculates "1 day before".
      const newDue = new Date("2027-03-02T17:00:00Z");
      await updateTask(
        db,
        user.id,
        id,
        input({
          dueAt: newDue,
          reminders: [{ remindAt: hoursBefore(newDue, 24), offsetMinutes: 1440 }],
        }),
      );

      expect(await reminderRows(db, id)).toEqual([
        { remindAt: hoursBefore(DUE, 48), status: "sent" },
        { remindAt: hoursBefore(newDue, 24), status: "pending" },
      ]);
    }));

  it("completing cancels pending reminders and reopening restores future ones", () =>
    withRollback(async ({ db }) => {
      const user = await createUser(db);
      const id = await createTask(
        db,
        user.id,
        input({
          reminders: [
            { remindAt: hoursBefore(NOW, 1), offsetMinutes: null },
            { remindAt: hoursBefore(DUE, 24), offsetMinutes: 1440 },
          ],
        }),
      );

      await setTaskCompleted(db, user.id, id, true, NOW);
      expect((await getTask(db, user.id, id))?.completedAt).toEqual(NOW);
      expect((await reminderRows(db, id)).map((r) => r.status)).toEqual(["cancelled", "cancelled"]);

      await setTaskCompleted(db, user.id, id, false, NOW);
      expect(await getTask(db, user.id, id)).toMatchObject({
        status: "pending",
        completedAt: null,
      });
      // The reminder whose time has passed stays cancelled.
      expect((await reminderRows(db, id)).map((r) => r.status)).toEqual(["cancelled", "pending"]);
    }));

  it("deleting removes reminders and the course once nothing uses it", () =>
    withRollback(async ({ db }) => {
      const user = await createUser(db);
      const course = await createCourse(db, user.id);
      const id = await createTask(
        db,
        user.id,
        input({
          courseId: course.id,
          reminders: [{ remindAt: hoursBefore(DUE, 1), offsetMinutes: 60 }],
        }),
      );

      await deleteTask(db, user.id, id);

      expect(await getTask(db, user.id, id)).toBeNull();
      expect(await reminderRows(db, id)).toEqual([]);
      expect(await db.select().from(courses).where(eq(courses.id, course.id))).toEqual([]);
    }));

  it("moving a task off a course removes the course if unused", () =>
    withRollback(async ({ db }) => {
      const user = await createUser(db);
      const course = await createCourse(db, user.id);
      const id = await createTask(db, user.id, input({ courseId: course.id }));
      await updateTask(db, user.id, id, input({ courseId: null }));
      expect(await db.select().from(courses).where(eq(courses.id, course.id))).toEqual([]);
    }));

  it("filters by status, type and course, and counts", () =>
    withRollback(async ({ db }) => {
      const user = await createUser(db);
      const course = await createCourse(db, user.id);
      await createTask(db, user.id, input({ title: "Overdue", dueAt: hoursBefore(NOW, 2) }));
      await createTask(
        db,
        user.id,
        input({ title: "Exam", type: "examination", courseId: course.id }),
      );
      const done = await createTask(db, user.id, input({ title: "Done" }));
      await setTaskCompleted(db, user.id, done, true, NOW);

      const titles = async (filter: Parameters<typeof listTasks>[2]) =>
        (await listTasks(db, user.id, filter, NOW)).map((task) => task.title);

      expect(await titles({ status: "pending" })).toEqual(["Overdue", "Exam"]);
      expect(await titles({ status: "overdue" })).toEqual(["Overdue"]);
      expect(await titles({ status: "completed" })).toEqual(["Done"]);
      expect(await titles({ status: "all" })).toEqual(["Overdue", "Exam", "Done"]);
      expect(await titles({ status: "all", type: "examination" })).toEqual(["Exam"]);
      expect(await titles({ status: "all", courseId: course.id })).toEqual(["Exam"]);
      expect(await countTasks(db, user.id, NOW)).toEqual({ pending: 2, overdue: 1, completed: 1 });
    }));

  it("never lets one user see or change another user's task", () =>
    withRollback(async ({ db }) => {
      const owner = await createUser(db);
      const intruder = await createUser(db);
      const id = await createTask(db, owner.id, input());

      expect(await getTask(db, intruder.id, id)).toBeNull();
      expect(await listTasks(db, intruder.id, { status: "all" }, NOW)).toEqual([]);
      await expect(updateTask(db, intruder.id, id, input())).rejects.toThrow(TaskNotFoundError);
      await expect(setTaskCompleted(db, intruder.id, id, true)).rejects.toThrow(TaskNotFoundError);
      await expect(deleteTask(db, intruder.id, id)).rejects.toThrow(TaskNotFoundError);
      expect(await getTask(db, owner.id, id)).toMatchObject({ status: "pending" });
    }));
  it("lists pending and completed tasks due within a time range", () =>
    withRollback(async ({ db }) => {
      const user = await createUser(db);
      await createTask(
        db,
        user.id,
        input({ title: "Before", dueAt: new Date("2027-02-28T23:59:00Z") }),
      );
      await createTask(
        db,
        user.id,
        input({ title: "Start", dueAt: new Date("2027-03-01T00:00:00Z") }),
      );
      const done = await createTask(db, user.id, input({ title: "Done", dueAt: DUE }));
      await setTaskCompleted(db, user.id, done, true, NOW);
      await createTask(
        db,
        user.id,
        input({ title: "End", dueAt: new Date("2027-03-08T00:00:00Z") }),
      );

      const tasks = await listTasksDueBetween(
        db,
        user.id,
        new Date("2027-03-01T00:00:00Z"),
        new Date("2027-03-08T00:00:00Z"),
      );
      expect(tasks.map((task) => task.title)).toEqual(["Start", "Done"]);
    }));
});
