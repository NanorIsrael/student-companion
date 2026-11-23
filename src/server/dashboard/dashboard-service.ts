import { and, asc, desc, eq, gte, lt } from "drizzle-orm";
import { academicTasks, courses } from "@/db/schema";
import type { DbExecutor } from "@/db/types";
import { classesForDashboard, partitionTasks, UPCOMING_DAYS } from "@/lib/dashboard";
import { addDays, utcToZonedTime, zonedTimeToUtc } from "@/lib/dates";
import { listSchedules } from "@/server/classes/class-service";
import { countUnread } from "@/server/notifications/notification-service";
import { getOnboardingState, onboardingChecklist } from "@/server/onboarding/onboarding-service";
import { countTasks, taskListColumns } from "@/server/tasks/task-service";

/** Everything the dashboard shows, in one call. */

const MAX_ATTENTION_TASKS = 50;
const RECENTLY_COMPLETED_LIMIT = 5;

export async function getDashboard(
  db: DbExecutor,
  user: { id: string; timezone: string },
  now: Date,
) {
  const local = utcToZonedTime(now, user.timezone);
  // Pending tasks due before the end of the 7-day window (includes all overdue ones).
  const windowEnd = zonedTimeToUtc(addDays(local.date, UPCOMING_DAYS + 1), "00:00", user.timezone);

  const [attention, recentlyCompleted, counts, schedules, unread, onboarding] = await Promise.all([
    db
      .select(taskListColumns)
      .from(academicTasks)
      .leftJoin(courses, eq(courses.id, academicTasks.courseId))
      .where(
        and(
          eq(academicTasks.userId, user.id),
          eq(academicTasks.status, "pending"),
          lt(academicTasks.dueAt, windowEnd),
        ),
      )
      .orderBy(asc(academicTasks.dueAt))
      .limit(MAX_ATTENTION_TASKS),
    db
      .select(taskListColumns)
      .from(academicTasks)
      .leftJoin(courses, eq(courses.id, academicTasks.courseId))
      .where(
        and(
          eq(academicTasks.userId, user.id),
          eq(academicTasks.status, "completed"),
          gte(academicTasks.completedAt, new Date(now.getTime() - 7 * 86_400_000)),
        ),
      )
      .orderBy(desc(academicTasks.completedAt))
      .limit(RECENTLY_COMPLETED_LIMIT),
    countTasks(db, user.id, now),
    listSchedules(db, user.id),
    countUnread(db, user.id),
    getOnboardingState(db, user.id),
  ]);
  const hasClasses = schedules.length > 0;
  const hasTasks = counts.pending + counts.completed > 0;

  return {
    tasks: partitionTasks(attention, now, user.timezone),
    recentlyCompleted,
    counts,
    classes: classesForDashboard(schedules, local),
    hasClasses,
    hasTasks,
    unread,
    setupCompleted: onboarding.setupCompleted,
    checklist: onboardingChecklist(onboarding, { hasClasses, hasTasks }),
  };
}

export type Dashboard = Awaited<ReturnType<typeof getDashboard>>;
