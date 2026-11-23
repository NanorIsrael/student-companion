import { and, asc, desc, eq, gt, gte, inArray, lt, lte, sql, type SQL } from "drizzle-orm";
import { academicTasks, courses, reminders } from "@/db/schema";
import type { ReminderStatus, TaskPriority, TaskStatus, TaskType } from "@/db/schema";
import type { DbExecutor } from "@/db/types";
import type { TaskWrite } from "@/lib/validation/task";
import { courseBelongsToUser, deleteCourseIfUnused } from "@/server/courses/course-service";

/**
 * Academic task business logic (PROJECT_SCOPE.md Features 3 and 5).
 *
 * Reminder rules handled here (sending them is the reminder worker's job):
 * - saving a task replaces its not-yet-sent reminders with the ones on the
 *   form, so preset reminders follow a changed due date;
 * - completing a task cancels its pending reminders; reopening restores the
 *   ones that are still in the future;
 * - deleting a task deletes its reminders (foreign key cascade).
 */

export class TaskNotFoundError extends Error {
  constructor() {
    super("Task not found");
  }
}

export class CourseNotFoundError extends Error {
  constructor() {
    super("Course not found");
  }
}

export type TaskListItem = {
  id: string;
  title: string;
  type: TaskType;
  priority: TaskPriority;
  status: TaskStatus;
  dueAt: Date;
  completedAt: Date | null;
  courseId: string | null;
  courseName: string | null;
  courseCode: string | null;
};

export type TaskReminder = {
  id: string;
  remindAt: Date;
  offsetMinutes: number | null;
  status: ReminderStatus;
};

export type TaskDetail = TaskListItem & {
  description: string | null;
  reminders: TaskReminder[];
};

export type TaskStatusFilter = "pending" | "overdue" | "completed" | "all";

export type TaskFilter = {
  status: TaskStatusFilter;
  type?: TaskType | null;
  courseId?: string | null;
};

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isUuid = (value: string) => UUID_PATTERN.test(value);

/** Reminders the student can still edit (shown on the form); others are history. */
const EDITABLE_REMINDER_STATUSES: ReminderStatus[] = ["pending", "cancelled"];

/** Columns for TaskListItem (with a left join on courses). */
export const taskListColumns = {
  id: academicTasks.id,
  title: academicTasks.title,
  type: academicTasks.type,
  priority: academicTasks.priority,
  status: academicTasks.status,
  dueAt: academicTasks.dueAt,
  completedAt: academicTasks.completedAt,
  courseId: academicTasks.courseId,
  courseName: courses.name,
  courseCode: courses.code,
};

/**
 * Lists tasks. Pending and overdue lists are soonest-due first; completed is
 * most recently completed first; "all" shows pending before completed.
 */
export async function listTasks(
  db: DbExecutor,
  userId: string,
  filter: TaskFilter,
  now: Date,
  limit = 200,
): Promise<TaskListItem[]> {
  const conditions: (SQL | undefined)[] = [eq(academicTasks.userId, userId)];
  if (filter.status === "pending") conditions.push(eq(academicTasks.status, "pending"));
  if (filter.status === "overdue") {
    conditions.push(eq(academicTasks.status, "pending"), lte(academicTasks.dueAt, now));
  }
  if (filter.status === "completed") conditions.push(eq(academicTasks.status, "completed"));
  if (filter.type) conditions.push(eq(academicTasks.type, filter.type));
  if (filter.courseId && isUuid(filter.courseId)) {
    conditions.push(eq(academicTasks.courseId, filter.courseId));
  }

  const order =
    filter.status === "completed"
      ? [desc(academicTasks.completedAt), desc(academicTasks.dueAt)]
      : [asc(academicTasks.status), asc(academicTasks.dueAt), asc(academicTasks.createdAt)];

  return db
    .select(taskListColumns)
    .from(academicTasks)
    .leftJoin(courses, eq(courses.id, academicTasks.courseId))
    .where(and(...conditions))
    .orderBy(...order)
    .limit(limit);
}

/** Every task (pending or completed) due in [from, to), soonest first — for the calendar. */
export async function listTasksDueBetween(
  db: DbExecutor,
  userId: string,
  from: Date,
  to: Date,
): Promise<TaskListItem[]> {
  return db
    .select(taskListColumns)
    .from(academicTasks)
    .leftJoin(courses, eq(courses.id, academicTasks.courseId))
    .where(
      and(
        eq(academicTasks.userId, userId),
        gte(academicTasks.dueAt, from),
        lt(academicTasks.dueAt, to),
      ),
    )
    .orderBy(asc(academicTasks.dueAt), asc(academicTasks.createdAt));
}

export async function getTask(
  db: DbExecutor,
  userId: string,
  taskId: string,
): Promise<TaskDetail | null> {
  if (!isUuid(taskId)) return null;
  const [task] = await db
    .select({ ...taskListColumns, description: academicTasks.description })
    .from(academicTasks)
    .leftJoin(courses, eq(courses.id, academicTasks.courseId))
    .where(and(eq(academicTasks.id, taskId), eq(academicTasks.userId, userId)));
  if (!task) return null;

  const taskReminders = await db
    .select({
      id: reminders.id,
      remindAt: reminders.remindAt,
      offsetMinutes: reminders.offsetMinutes,
      status: reminders.status,
    })
    .from(reminders)
    .where(and(eq(reminders.taskId, taskId), eq(reminders.userId, userId)))
    .orderBy(asc(reminders.remindAt));

  return { ...task, reminders: taskReminders };
}

export async function createTask(
  db: DbExecutor,
  userId: string,
  input: TaskWrite,
): Promise<string> {
  return db.transaction(async (tx) => {
    await assertCourse(tx, userId, input.courseId);
    const [task] = await tx
      .insert(academicTasks)
      .values({
        userId,
        title: input.title,
        description: input.description,
        type: input.type,
        priority: input.priority,
        courseId: input.courseId,
        dueAt: input.dueAt,
      })
      .returning({ id: academicTasks.id });
    await insertReminders(tx, userId, task.id, input.reminders, "pending");
    return task.id;
  });
}

export async function updateTask(
  db: DbExecutor,
  userId: string,
  taskId: string,
  input: TaskWrite,
): Promise<void> {
  if (!isUuid(taskId)) throw new TaskNotFoundError();
  await db.transaction(async (tx) => {
    const [current] = await tx
      .select({ courseId: academicTasks.courseId, status: academicTasks.status })
      .from(academicTasks)
      .where(and(eq(academicTasks.id, taskId), eq(academicTasks.userId, userId)))
      .for("update");
    if (!current) throw new TaskNotFoundError();
    await assertCourse(tx, userId, input.courseId);

    await tx
      .update(academicTasks)
      .set({
        title: input.title,
        description: input.description,
        type: input.type,
        priority: input.priority,
        courseId: input.courseId,
        dueAt: input.dueAt,
      })
      .where(eq(academicTasks.id, taskId));

    // Replace the editable reminders; sent, failed and in-flight ones stay as history.
    await tx
      .delete(reminders)
      .where(
        and(eq(reminders.taskId, taskId), inArray(reminders.status, EDITABLE_REMINDER_STATUSES)),
      );
    await insertReminders(
      tx,
      userId,
      taskId,
      input.reminders,
      current.status === "completed" ? "cancelled" : "pending",
    );

    if (current.courseId && current.courseId !== input.courseId) {
      await deleteCourseIfUnused(tx, userId, current.courseId);
    }
  });
}

/** Marks a task completed (cancelling pending reminders) or reopens it. */
export async function setTaskCompleted(
  db: DbExecutor,
  userId: string,
  taskId: string,
  completed: boolean,
  now: Date = new Date(),
): Promise<void> {
  if (!isUuid(taskId)) throw new TaskNotFoundError();
  await db.transaction(async (tx) => {
    const [task] = await tx
      .update(academicTasks)
      .set(
        completed
          ? { status: "completed", completedAt: now }
          : { status: "pending", completedAt: null },
      )
      .where(and(eq(academicTasks.id, taskId), eq(academicTasks.userId, userId)))
      .returning({ id: academicTasks.id });
    if (!task) throw new TaskNotFoundError();

    if (completed) {
      await tx
        .update(reminders)
        .set({ status: "cancelled" })
        .where(and(eq(reminders.taskId, taskId), eq(reminders.status, "pending")));
    } else {
      await tx
        .update(reminders)
        .set({ status: "pending" })
        .where(
          and(
            eq(reminders.taskId, taskId),
            eq(reminders.status, "cancelled"),
            gt(reminders.remindAt, now),
          ),
        );
    }
  });
}

export async function deleteTask(db: DbExecutor, userId: string, taskId: string): Promise<void> {
  if (!isUuid(taskId)) throw new TaskNotFoundError();
  await db.transaction(async (tx) => {
    const [deleted] = await tx
      .delete(academicTasks)
      .where(and(eq(academicTasks.id, taskId), eq(academicTasks.userId, userId)))
      .returning({ courseId: academicTasks.courseId });
    if (!deleted) throw new TaskNotFoundError();
    if (deleted.courseId) await deleteCourseIfUnused(tx, userId, deleted.courseId);
  });
}

/** Pending, overdue and completed counts (for filter tabs and the dashboard). */
export async function countTasks(db: DbExecutor, userId: string, now: Date) {
  const [counts] = await db
    .select({
      pending: sql<number>`count(*) filter (where ${academicTasks.status} = 'pending')::int`,
      overdue: sql<number>`count(*) filter (where ${academicTasks.status} = 'pending' and ${academicTasks.dueAt} <= ${now})::int`,
      completed: sql<number>`count(*) filter (where ${academicTasks.status} = 'completed')::int`,
    })
    .from(academicTasks)
    .where(eq(academicTasks.userId, userId));
  return counts;
}

async function assertCourse(tx: DbExecutor, userId: string, courseId: string | null) {
  if (courseId && !(await courseBelongsToUser(tx, userId, courseId))) {
    throw new CourseNotFoundError();
  }
}

async function insertReminders(
  tx: DbExecutor,
  userId: string,
  taskId: string,
  list: TaskWrite["reminders"],
  status: "pending" | "cancelled",
) {
  if (list.length === 0) return;
  await tx
    .insert(reminders)
    .values(
      list.map((reminder) => ({
        userId,
        taskId,
        remindAt: reminder.remindAt,
        offsetMinutes: reminder.offsetMinutes,
        status,
      })),
    )
    // A reminder already sent for the same moment is not sent twice.
    .onConflictDoNothing({ target: [reminders.taskId, reminders.remindAt] });
}
