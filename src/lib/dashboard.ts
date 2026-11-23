import { addDays, utcToZonedTime } from "@/lib/dates";
import { isOverdue } from "@/lib/task-display";
import {
  occurrencesOn,
  upcomingOccurrences,
  type ClassOccurrence,
  type ScheduleLike,
} from "@/lib/timetable";

/**
 * Pure dashboard rules (PROJECT_SCOPE.md Feature 6): what needs attention
 * first — overdue, then due today, then the next 7 days.
 */

export const UPCOMING_DAYS = 7;

type DashboardTask = { status: string; dueAt: Date };

/** Splits pending tasks into overdue, due later today, and due in the next 7 days. */
export function partitionTasks<T extends DashboardTask>(tasks: T[], now: Date, timeZone: string) {
  const today = utcToZonedTime(now, timeZone).date;
  const lastUpcomingDay = addDays(today, UPCOMING_DAYS);
  const result = { overdue: [] as T[], today: [] as T[], upcoming: [] as T[] };

  for (const task of tasks) {
    if (task.status !== "pending") continue;
    if (isOverdue(task, now)) {
      result.overdue.push(task);
      continue;
    }
    const dueDate = utcToZonedTime(task.dueAt, timeZone).date;
    if (dueDate === today) result.today.push(task);
    else if (dueDate <= lastUpcomingDay) result.upcoming.push(task);
  }
  return result;
}

export type DashboardClass = ClassOccurrence & { ongoing: boolean };

/**
 * Today's classes that haven't ended (marking the one in progress); if none
 * remain today, the next class within four weeks (scope Feature 6).
 */
export function classesForDashboard(
  schedules: ScheduleLike[],
  now: { date: string; time: string },
): { heading: "today" | "next"; classes: DashboardClass[] } {
  const remainingToday = occurrencesOn(now.date, schedules)
    .filter((occurrence) => occurrence.endTime > now.time)
    .map((occurrence) => ({ ...occurrence, ongoing: occurrence.startTime <= now.time }));
  if (remainingToday.length > 0) return { heading: "today", classes: remainingToday };

  const [next] = upcomingOccurrences(schedules, now, 1);
  return { heading: "next", classes: next ? [{ ...next, ongoing: false }] : [] };
}
