import { and, eq, inArray } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { classSlots, courses } from "@/db/schema";
import type { ClassScheduleInput } from "@/lib/validation/class-schedule";
import {
  ClassNotFoundError,
  createSchedule,
  deleteSchedule,
  findOverlaps,
  getSchedule,
  lastSavedClassDefaults,
  listSchedules,
  updateSchedule,
} from "@/server/classes/class-service";
import { listCourses } from "@/server/courses/course-service";
import { createTask, createUser, withRollback } from "./db";

function input(overrides: Partial<ClassScheduleInput> = {}): ClassScheduleInput {
  return {
    courseName: "Data Structures",
    courseCode: "CSC 201",
    venue: "LT 1",
    startDate: "2027-01-11",
    endDate: "2027-04-30",
    slots: [
      { dayOfWeek: 0, startTime: "10:00", endTime: "12:00" },
      { dayOfWeek: 3, startTime: "10:00", endTime: "12:00" },
    ],
    ...overrides,
  };
}

describe("class service", () => {
  it("creates a class with its course and weekly slots", () =>
    withRollback(async ({ db }) => {
      const user = await createUser(db);
      const id = await createSchedule(db, user.id, input());

      expect(await getSchedule(db, user.id, id)).toMatchObject({
        courseName: "Data Structures",
        courseCode: "CSC 201",
        venue: "LT 1",
        startDate: "2027-01-11",
        endDate: "2027-04-30",
        slots: [
          { dayOfWeek: 0, startTime: "10:00", endTime: "12:00" },
          { dayOfWeek: 3, startTime: "10:00", endTime: "12:00" },
        ],
      });
    }));

  it("reuses an existing course regardless of case and keeps its code when none is typed", () =>
    withRollback(async ({ db }) => {
      const user = await createUser(db);
      await createSchedule(db, user.id, input());
      await createSchedule(
        db,
        user.id,
        input({ courseName: "data structures", courseCode: null, venue: "Lab 2" }),
      );

      expect(await listCourses(db, user.id)).toEqual([
        expect.objectContaining({ name: "Data Structures", code: "CSC 201" }),
      ]);
      expect(await listSchedules(db, user.id)).toHaveLength(2);
    }));

  it("renames the course everywhere when edited from one of its classes", () =>
    withRollback(async ({ db }) => {
      const user = await createUser(db);
      const first = await createSchedule(db, user.id, input());
      const second = await createSchedule(db, user.id, input({ venue: "Lab 2" }));
      const [{ id: courseId }] = await listCourses(db, user.id);
      const task = await createTask(db, user.id, { courseId });

      await updateSchedule(
        db,
        user.id,
        first,
        input({ courseName: "Data Structures & Algorithms", courseCode: "CSC 202" }),
      );

      const other = await getSchedule(db, user.id, second);
      expect(other).toMatchObject({
        courseId,
        courseName: "Data Structures & Algorithms",
        courseCode: "CSC 202",
      });
      expect(task.courseId).toBe(courseId);
    }));

  it("moves a class to another existing course and removes the unused old course", () =>
    withRollback(async ({ db }) => {
      const user = await createUser(db);
      const id = await createSchedule(db, user.id, input({ courseName: "Statistics" }));
      await createSchedule(db, user.id, input({ courseName: "Algorithms" }));

      await updateSchedule(db, user.id, id, input({ courseName: "ALGORITHMS", courseCode: null }));

      expect((await listCourses(db, user.id)).map((c) => c.name)).toEqual(["Algorithms"]);
    }));

  it("replaces the weekly slots on edit", () =>
    withRollback(async ({ db }) => {
      const user = await createUser(db);
      const id = await createSchedule(db, user.id, input());
      await updateSchedule(
        db,
        user.id,
        id,
        input({ slots: [{ dayOfWeek: 4, startTime: "08:00", endTime: "09:00" }] }),
      );

      const slots = await db.select().from(classSlots).where(eq(classSlots.classScheduleId, id));
      expect(slots).toHaveLength(1);
      expect(slots[0]).toMatchObject({ dayOfWeek: 4, startTime: "08:00:00" });
    }));

  it("deletes a class and its course, but keeps a course still used by a task", () =>
    withRollback(async ({ db }) => {
      const user = await createUser(db);
      const unused = await createSchedule(db, user.id, input({ courseName: "Statistics" }));
      const used = await createSchedule(db, user.id, input({ courseName: "Algorithms" }));
      const algorithms = (await listCourses(db, user.id)).find((c) => c.name === "Algorithms");
      await createTask(db, user.id, { courseId: algorithms!.id });

      await deleteSchedule(db, user.id, unused);
      await deleteSchedule(db, user.id, used);

      expect(await listSchedules(db, user.id)).toEqual([]);
      expect((await listCourses(db, user.id)).map((c) => c.name)).toEqual(["Algorithms"]);
    }));

  it("never lets one user read, edit or delete another user's class", () =>
    withRollback(async ({ db }) => {
      const owner = await createUser(db);
      const intruder = await createUser(db);
      const id = await createSchedule(db, owner.id, input());

      expect(await getSchedule(db, intruder.id, id)).toBeNull();
      await expect(updateSchedule(db, intruder.id, id, input())).rejects.toThrow(
        ClassNotFoundError,
      );
      await expect(deleteSchedule(db, intruder.id, id)).rejects.toThrow(ClassNotFoundError);
      await expect(deleteSchedule(db, intruder.id, "not-a-uuid")).rejects.toThrow(
        ClassNotFoundError,
      );
      // Same course name, separate course per user.
      await createSchedule(db, intruder.id, input());
      const all = await db
        .select()
        .from(courses)
        .where(
          and(
            eq(courses.name, "Data Structures"),
            inArray(courses.userId, [owner.id, intruder.id]),
          ),
        );
      expect(new Set(all.map((c) => c.userId))).toEqual(new Set([owner.id, intruder.id]));
    }));

  it("finds clashes with other classes, excluding the class being edited", () =>
    withRollback(async ({ db }) => {
      const user = await createUser(db);
      const id = await createSchedule(db, user.id, input());
      const clash = input({ slots: [{ dayOfWeek: 0, startTime: "11:00", endTime: "13:00" }] });

      expect(await findOverlaps(db, user.id, clash)).toEqual([
        expect.objectContaining({ scheduleId: id, courseName: "Data Structures", dayOfWeek: 0 }),
      ]);
      expect(await findOverlaps(db, user.id, clash, id)).toEqual([]);
    }));

  it("pre-fills term dates from the most recently saved class", () =>
    withRollback(async ({ db }) => {
      const user = await createUser(db);
      expect(await lastSavedClassDefaults(db, user.id)).toBeNull();

      const id = await createSchedule(db, user.id, input());
      await createSchedule(db, user.id, input({ courseName: "Statistics" }));
      await updateSchedule(
        db,
        user.id,
        id,
        input({ startDate: "2027-05-03", endDate: "2027-08-27", venue: "Main Hall" }),
      );

      expect(await lastSavedClassDefaults(db, user.id)).toEqual({
        startDate: "2027-05-03",
        endDate: "2027-08-27",
        venue: "Main Hall",
      });
    }));
});
