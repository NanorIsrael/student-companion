import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { academicTasks, classSchedules, classSlots, courses } from "@/db/schema";
import {
  createCourse,
  createTask,
  createUser,
  expectDbError,
  withRollback,
  type TestDb,
} from "./db";

async function createSchedule(db: TestDb, userId: string, courseId: string) {
  const [schedule] = await db
    .insert(classSchedules)
    .values({ userId, courseId, venue: "LT 2", startDate: "2027-01-11", endDate: "2027-04-30" })
    .returning();
  return schedule;
}

describe("courses table", () => {
  it("treats course names as unique per user, ignoring case", () =>
    withRollback(async ({ db, client }) => {
      const user = await createUser(db);
      await createCourse(db, user.id, { name: "Data Structures" });
      const error = await expectDbError(client, () =>
        createCourse(db, user.id, { name: "data structures" }),
      );
      expect(error.constraint).toBe("courses_user_id_name_unique");
    }));

  it("allows different users to have a course with the same name", () =>
    withRollback(async ({ db }) => {
      const ama = await createUser(db);
      const kofi = await createUser(db, { name: "Kofi Boateng" });
      await createCourse(db, ama.id, { name: "Data Structures" });
      await expect(createCourse(db, kofi.id, { name: "Data Structures" })).resolves.toBeDefined();
    }));

  it("rejects a blank course name", () =>
    withRollback(async ({ db, client }) => {
      const user = await createUser(db);
      const error = await expectDbError(client, () => createCourse(db, user.id, { name: " " }));
      expect(error.constraint).toBe("courses_name_not_blank");
    }));

  it("cannot be deleted while a class schedule uses it", () =>
    withRollback(async ({ db, client }) => {
      const user = await createUser(db);
      const course = await createCourse(db, user.id);
      await createSchedule(db, user.id, course.id);
      const error = await expectDbError(client, () =>
        db.delete(courses).where(eq(courses.id, course.id)),
      );
      expect(error.constraint).toBe("class_schedules_course_owner_fk");
    }));
});

describe("class_schedules and class_slots tables", () => {
  it("rejects an end date before the start date", () =>
    withRollback(async ({ db, client }) => {
      const user = await createUser(db);
      const course = await createCourse(db, user.id);
      const error = await expectDbError(client, () =>
        db.insert(classSchedules).values({
          userId: user.id,
          courseId: course.id,
          startDate: "2027-04-30",
          endDate: "2027-01-11",
        }),
      );
      expect(error.constraint).toBe("class_schedules_date_range");
    }));

  it("prevents a schedule from referencing another user's course", () =>
    withRollback(async ({ db, client }) => {
      const ama = await createUser(db);
      const kofi = await createUser(db, { name: "Kofi Boateng" });
      const kofisCourse = await createCourse(db, kofi.id);
      const error = await expectDbError(client, () => createSchedule(db, ama.id, kofisCourse.id));
      expect(error.constraint).toBe("class_schedules_course_owner_fk");
    }));

  it("stores several weekly slots for one schedule", () =>
    withRollback(async ({ db }) => {
      const user = await createUser(db);
      const course = await createCourse(db, user.id);
      const schedule = await createSchedule(db, user.id, course.id);
      await db.insert(classSlots).values([
        { classScheduleId: schedule.id, dayOfWeek: 0, startTime: "10:00", endTime: "12:00" },
        { classScheduleId: schedule.id, dayOfWeek: 3, startTime: "14:00", endTime: "15:30" },
      ]);
      const slots = await db
        .select()
        .from(classSlots)
        .where(eq(classSlots.classScheduleId, schedule.id));
      expect(slots.map((s) => [s.dayOfWeek, s.startTime, s.endTime])).toEqual(
        expect.arrayContaining([
          [0, "10:00:00", "12:00:00"],
          [3, "14:00:00", "15:30:00"],
        ]),
      );
    }));

  it("rejects a slot that ends before it starts", () =>
    withRollback(async ({ db, client }) => {
      const user = await createUser(db);
      const course = await createCourse(db, user.id);
      const schedule = await createSchedule(db, user.id, course.id);
      const error = await expectDbError(client, () =>
        db.insert(classSlots).values({
          classScheduleId: schedule.id,
          dayOfWeek: 1,
          startTime: "12:00",
          endTime: "10:00",
        }),
      );
      expect(error.constraint).toBe("class_slots_time_range");
    }));

  it("rejects an invalid day of week", () =>
    withRollback(async ({ db, client }) => {
      const user = await createUser(db);
      const course = await createCourse(db, user.id);
      const schedule = await createSchedule(db, user.id, course.id);
      const error = await expectDbError(client, () =>
        db.insert(classSlots).values({
          classScheduleId: schedule.id,
          dayOfWeek: 7,
          startTime: "10:00",
          endTime: "11:00",
        }),
      );
      expect(error.constraint).toBe("class_slots_day_of_week_range");
    }));

  it("deletes slots when their schedule is deleted", () =>
    withRollback(async ({ db }) => {
      const user = await createUser(db);
      const course = await createCourse(db, user.id);
      const schedule = await createSchedule(db, user.id, course.id);
      await db.insert(classSlots).values({
        classScheduleId: schedule.id,
        dayOfWeek: 2,
        startTime: "08:00",
        endTime: "09:00",
      });

      await db.delete(classSchedules).where(eq(classSchedules.id, schedule.id));

      const remaining = await db
        .select()
        .from(classSlots)
        .where(eq(classSlots.classScheduleId, schedule.id));
      expect(remaining).toHaveLength(0);
    }));
});

describe("academic_tasks table", () => {
  it("applies defaults: assignment, medium priority, pending", () =>
    withRollback(async ({ db }) => {
      const user = await createUser(db);
      const task = await createTask(db, user.id);
      expect(task.type).toBe("assignment");
      expect(task.priority).toBe("medium");
      expect(task.status).toBe("pending");
      expect(task.courseId).toBeNull();
      expect(task.completedAt).toBeNull();
    }));

  it("requires completed_at exactly when the task is completed", () =>
    withRollback(async ({ db, client }) => {
      const user = await createUser(db);

      const completedWithoutDate = await expectDbError(client, () =>
        createTask(db, user.id, { status: "completed" }),
      );
      expect(completedWithoutDate.constraint).toBe("academic_tasks_completion_consistent");

      const pendingWithDate = await expectDbError(client, () =>
        createTask(db, user.id, { completedAt: new Date() }),
      );
      expect(pendingWithDate.constraint).toBe("academic_tasks_completion_consistent");

      await expect(
        createTask(db, user.id, { status: "completed", completedAt: new Date() }),
      ).resolves.toBeDefined();
    }));

  it("prevents a task from referencing another user's course", () =>
    withRollback(async ({ db, client }) => {
      const ama = await createUser(db);
      const kofi = await createUser(db, { name: "Kofi Boateng" });
      const kofisCourse = await createCourse(db, kofi.id);
      const error = await expectDbError(client, () =>
        createTask(db, ama.id, { courseId: kofisCourse.id }),
      );
      expect(error.constraint).toBe("academic_tasks_course_owner_fk");
    }));

  it("rejects a blank title", () =>
    withRollback(async ({ db, client }) => {
      const user = await createUser(db);
      const error = await expectDbError(client, () => createTask(db, user.id, { title: "" }));
      expect(error.constraint).toBe("academic_tasks_title_not_blank");
    }));

  it("stores tests and examinations as tasks", () =>
    withRollback(async ({ db }) => {
      const user = await createUser(db);
      const exam = await createTask(db, user.id, { title: "Final exam", type: "examination" });
      const rows = await db.select().from(academicTasks).where(eq(academicTasks.id, exam.id));
      expect(rows[0].type).toBe("examination");
    }));
});
