import { and, asc, desc, eq, exists, inArray, sql } from "drizzle-orm";
import { academicTasks, classSchedules, classSlots, courses } from "@/db/schema";
import type { DbExecutor } from "@/db/types";
import { toHourMinute } from "@/lib/dates";
import { findScheduleOverlaps, type ScheduleLike, type Slot } from "@/lib/timetable";
import type { ClassScheduleInput } from "@/lib/validation/class-schedule";

/**
 * Class schedule business logic (PROJECT_SCOPE.md Feature 2).
 *
 * Courses have no screen of their own: they are found or created from the
 * course name typed on the class form, renamed from it, and deleted once no
 * class or task uses them. Every query is scoped to the user; composite
 * foreign keys stop a class from pointing at another user's course.
 */

export type ClassSchedule = ScheduleLike & {
  courseId: string;
  updatedAt: Date;
};

export type CourseOption = { id: string; name: string; code: string | null };

export class ClassNotFoundError extends Error {
  constructor() {
    super("Class schedule not found");
  }
}

export async function listCourses(db: DbExecutor, userId: string): Promise<CourseOption[]> {
  return db
    .select({ id: courses.id, name: courses.name, code: courses.code })
    .from(courses)
    .where(eq(courses.userId, userId))
    .orderBy(asc(sql`lower(${courses.name})`));
}

/** All of the user's classes with their weekly slots, ordered by course name. */
export async function listSchedules(
  db: DbExecutor,
  userId: string,
  onlyScheduleId?: string,
): Promise<ClassSchedule[]> {
  const rows = await db
    .select({
      id: classSchedules.id,
      courseId: courses.id,
      courseName: courses.name,
      courseCode: courses.code,
      venue: classSchedules.venue,
      startDate: classSchedules.startDate,
      endDate: classSchedules.endDate,
      updatedAt: classSchedules.updatedAt,
    })
    .from(classSchedules)
    .innerJoin(courses, eq(courses.id, classSchedules.courseId))
    .where(
      and(
        eq(classSchedules.userId, userId),
        onlyScheduleId ? eq(classSchedules.id, onlyScheduleId) : undefined,
      ),
    )
    .orderBy(asc(sql`lower(${courses.name})`), asc(classSchedules.startDate));

  if (rows.length === 0) return [];

  const slots = await db
    .select({
      classScheduleId: classSlots.classScheduleId,
      dayOfWeek: classSlots.dayOfWeek,
      startTime: classSlots.startTime,
      endTime: classSlots.endTime,
    })
    .from(classSlots)
    .where(
      inArray(
        classSlots.classScheduleId,
        rows.map((row) => row.id),
      ),
    )
    .orderBy(asc(classSlots.dayOfWeek), asc(classSlots.startTime));

  const slotsBySchedule = new Map<string, Slot[]>();
  for (const slot of slots) {
    const list = slotsBySchedule.get(slot.classScheduleId) ?? [];
    list.push({
      dayOfWeek: slot.dayOfWeek,
      startTime: toHourMinute(slot.startTime),
      endTime: toHourMinute(slot.endTime),
    });
    slotsBySchedule.set(slot.classScheduleId, list);
  }

  return rows.map((row) => ({ ...row, slots: slotsBySchedule.get(row.id) ?? [] }));
}

export async function getSchedule(
  db: DbExecutor,
  userId: string,
  scheduleId: string,
): Promise<ClassSchedule | null> {
  if (!isUuid(scheduleId)) return null;
  const [schedule] = await listSchedules(db, userId, scheduleId);
  return schedule ?? null;
}

/**
 * Term dates and venue of the most recently saved class, used to pre-fill the
 * next new class so students enter term dates once.
 */
export async function lastSavedClassDefaults(db: DbExecutor, userId: string) {
  const [last] = await db
    .select({
      startDate: classSchedules.startDate,
      endDate: classSchedules.endDate,
      venue: classSchedules.venue,
    })
    .from(classSchedules)
    .where(eq(classSchedules.userId, userId))
    .orderBy(desc(classSchedules.updatedAt))
    .limit(1);
  return last ?? null;
}

/** Existing classes that clash with the submitted one (warn, don't block). */
export async function findOverlaps(
  db: DbExecutor,
  userId: string,
  input: Pick<ClassScheduleInput, "startDate" | "endDate" | "slots">,
  excludeScheduleId?: string,
) {
  return findScheduleOverlaps(input, await listSchedules(db, userId), excludeScheduleId);
}

export async function createSchedule(
  db: DbExecutor,
  userId: string,
  input: ClassScheduleInput,
): Promise<string> {
  return db.transaction(async (tx) => {
    const courseId = await resolveCourse(tx, userId, input);
    const [schedule] = await tx
      .insert(classSchedules)
      .values({
        userId,
        courseId,
        venue: input.venue,
        startDate: input.startDate,
        endDate: input.endDate,
      })
      .returning({ id: classSchedules.id });
    await insertSlots(tx, schedule.id, input.slots);
    return schedule.id;
  });
}

export async function updateSchedule(
  db: DbExecutor,
  userId: string,
  scheduleId: string,
  input: ClassScheduleInput,
): Promise<void> {
  if (!isUuid(scheduleId)) throw new ClassNotFoundError();
  await db.transaction(async (tx) => {
    const [current] = await tx
      .select({ courseId: classSchedules.courseId })
      .from(classSchedules)
      .where(and(eq(classSchedules.id, scheduleId), eq(classSchedules.userId, userId)))
      .for("update");
    if (!current) throw new ClassNotFoundError();

    const courseId = await resolveCourse(tx, userId, input, current.courseId);
    await tx
      .update(classSchedules)
      .set({
        courseId,
        venue: input.venue,
        startDate: input.startDate,
        endDate: input.endDate,
        // Bump even when only slots change, so "most recently saved" is accurate.
        updatedAt: new Date(),
      })
      .where(eq(classSchedules.id, scheduleId));

    await tx.delete(classSlots).where(eq(classSlots.classScheduleId, scheduleId));
    await insertSlots(tx, scheduleId, input.slots);

    if (courseId !== current.courseId) await deleteCourseIfUnused(tx, userId, current.courseId);
  });
}

export async function deleteSchedule(
  db: DbExecutor,
  userId: string,
  scheduleId: string,
): Promise<void> {
  if (!isUuid(scheduleId)) throw new ClassNotFoundError();
  await db.transaction(async (tx) => {
    const [deleted] = await tx
      .delete(classSchedules)
      .where(and(eq(classSchedules.id, scheduleId), eq(classSchedules.userId, userId)))
      .returning({ courseId: classSchedules.courseId });
    if (!deleted) throw new ClassNotFoundError();
    await deleteCourseIfUnused(tx, userId, deleted.courseId);
  });
}

/** Removes a course once no class schedule or task references it. */
export async function deleteCourseIfUnused(
  db: DbExecutor,
  userId: string,
  courseId: string,
): Promise<boolean> {
  const deleted = await db
    .delete(courses)
    .where(
      and(
        eq(courses.id, courseId),
        eq(courses.userId, userId),
        sql`not ${exists(
          db
            .select({ one: sql`1` })
            .from(classSchedules)
            .where(eq(classSchedules.courseId, courseId)),
        )}`,
        sql`not ${exists(
          db
            .select({ one: sql`1` })
            .from(academicTasks)
            .where(eq(academicTasks.courseId, courseId)),
        )}`,
      ),
    )
    .returning({ id: courses.id });
  return deleted.length > 0;
}

/**
 * Picks the course for a saved class from the typed name (case-insensitive):
 *
 * - The name matches one of the user's courses: use it. A typed course code
 *   replaces the stored one; a blank code keeps it, unless this is the class's
 *   own course being edited, where the form shows the code and blank clears it.
 * - No match while editing: rename the class's current course, which updates
 *   it everywhere it is used (scope: "editing a course name … updates it everywhere").
 * - No match on a new class: create the course.
 */
async function resolveCourse(
  tx: DbExecutor,
  userId: string,
  input: Pick<ClassScheduleInput, "courseName" | "courseCode">,
  currentCourseId?: string,
): Promise<string> {
  const [existing] = await tx
    .select({ id: courses.id })
    .from(courses)
    .where(
      and(eq(courses.userId, userId), sql`lower(${courses.name}) = lower(${input.courseName})`),
    )
    .for("update");

  if (existing && existing.id === currentCourseId) {
    // Same course: allow changing the name's case and the code (including clearing it).
    await tx
      .update(courses)
      .set({ name: input.courseName, code: input.courseCode })
      .where(eq(courses.id, existing.id));
    return existing.id;
  }

  if (existing) {
    if (input.courseCode !== null) {
      await tx.update(courses).set({ code: input.courseCode }).where(eq(courses.id, existing.id));
    }
    return existing.id;
  }

  if (currentCourseId) {
    await tx
      .update(courses)
      .set({ name: input.courseName, code: input.courseCode })
      .where(and(eq(courses.id, currentCourseId), eq(courses.userId, userId)));
    return currentCourseId;
  }

  // A concurrent request may create the same course; fall back to reading it.
  const [created] = await tx
    .insert(courses)
    .values({ userId, name: input.courseName, code: input.courseCode })
    .onConflictDoNothing()
    .returning({ id: courses.id });
  if (created) return created.id;

  const [raced] = await tx
    .select({ id: courses.id })
    .from(courses)
    .where(
      and(eq(courses.userId, userId), sql`lower(${courses.name}) = lower(${input.courseName})`),
    );
  if (!raced) throw new Error("Could not create or find the course");
  return raced.id;
}

async function insertSlots(tx: DbExecutor, scheduleId: string, slots: Slot[]) {
  await tx.insert(classSlots).values(
    slots.map((slot) => ({
      classScheduleId: scheduleId,
      dayOfWeek: slot.dayOfWeek,
      startTime: slot.startTime,
      endTime: slot.endTime,
    })),
  );
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Rejects malformed ids before they reach PostgreSQL (which would raise an error). */
function isUuid(value: string): boolean {
  return UUID_PATTERN.test(value);
}
