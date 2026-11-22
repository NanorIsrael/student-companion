import { sql } from "drizzle-orm";
import {
  check,
  date,
  foreignKey,
  index,
  pgTable,
  smallint,
  text,
  time,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { users } from "./auth";
import { createdAt, id, instant, updatedAt } from "./columns";
import { taskPriorityEnum, taskStatusEnum, taskTypeEnum } from "./enums";

/**
 * Courses are created implicitly from the class form (no management UI in Phase 1).
 *
 * Data isolation: (id, user_id) is unique so child tables can use composite
 * foreign keys. A class or task can then only reference a course owned by the
 * same user, and the database enforces it.
 */
export const courses = pgTable(
  "courses",
  {
    id: id(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("course_name").notNull(),
    code: text("course_code"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    unique("courses_id_user_id_unique").on(t.id, t.userId),
    uniqueIndex("courses_user_id_name_unique").on(t.userId, sql`lower(${t.name})`),
    check("courses_name_not_blank", sql`char_length(btrim(${t.name})) between 1 and 120`),
    check("courses_code_length", sql`${t.code} is null or char_length(${t.code}) <= 20`),
  ],
);

/** A course offering for a date range (the term). Its weekly times are class slots. */
export const classSchedules = pgTable(
  "class_schedules",
  {
    id: id(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    courseId: uuid("course_id").notNull(),
    venue: text("venue"),
    /** Calendar dates (no time zone), e.g. "2027-01-11". */
    startDate: date("start_date", { mode: "string" }).notNull(),
    endDate: date("end_date", { mode: "string" }).notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    // Restrict: a course in use cannot be deleted (orphan cleanup deletes unused ones).
    foreignKey({
      name: "class_schedules_course_owner_fk",
      columns: [t.courseId, t.userId],
      foreignColumns: [courses.id, courses.userId],
    }).onDelete("restrict"),
    check("class_schedules_date_range", sql`${t.endDate} >= ${t.startDate}`),
    check(
      "class_schedules_venue_length",
      sql`${t.venue} is null or char_length(${t.venue}) <= 120`,
    ),
    index("class_schedules_user_dates_idx").on(t.userId, t.startDate, t.endDate),
    index("class_schedules_course_id_idx").on(t.courseId),
  ],
);

/**
 * A weekly meeting time. `day_of_week`: 0 = Monday … 6 = Sunday (ISO order, zero-based).
 * Times are local wall-clock times in the user's time zone.
 */
export const classSlots = pgTable(
  "class_slots",
  {
    id: id(),
    classScheduleId: uuid("class_schedule_id")
      .notNull()
      .references(() => classSchedules.id, { onDelete: "cascade" }),
    dayOfWeek: smallint("day_of_week").notNull(),
    startTime: time("start_time").notNull(),
    endTime: time("end_time").notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check("class_slots_day_of_week_range", sql`${t.dayOfWeek} between 0 and 6`),
    check("class_slots_time_range", sql`${t.endTime} > ${t.startTime}`),
    unique("class_slots_schedule_day_start_unique").on(t.classScheduleId, t.dayOfWeek, t.startTime),
  ],
);

/** Assignments, tests, examinations, projects and other tasks. */
export const academicTasks = pgTable(
  "academic_tasks",
  {
    id: id(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    courseId: uuid("course_id"),
    title: text("title").notNull(),
    description: text("description"),
    type: taskTypeEnum("task_type").notNull().default("assignment"),
    priority: taskPriorityEnum("priority").notNull().default("medium"),
    /** Deadline, or the start time of a test/exam (UTC). */
    dueAt: instant("due_at").notNull(),
    status: taskStatusEnum("status").notNull().default("pending"),
    completedAt: instant("completed_at"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    unique("academic_tasks_id_user_id_unique").on(t.id, t.userId),
    // A null course_id skips the check (MATCH SIMPLE), so the course stays optional.
    foreignKey({
      name: "academic_tasks_course_owner_fk",
      columns: [t.courseId, t.userId],
      foreignColumns: [courses.id, courses.userId],
    }).onDelete("restrict"),
    check("academic_tasks_title_not_blank", sql`char_length(btrim(${t.title})) between 1 and 200`),
    check(
      "academic_tasks_description_length",
      sql`${t.description} is null or char_length(${t.description}) <= 5000`,
    ),
    check(
      "academic_tasks_completion_consistent",
      sql`(${t.status} = 'completed') = (${t.completedAt} is not null)`,
    ),
    index("academic_tasks_user_status_due_idx").on(t.userId, t.status, t.dueAt),
    index("academic_tasks_user_course_idx").on(t.userId, t.courseId),
  ],
);
