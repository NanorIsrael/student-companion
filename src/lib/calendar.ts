import { addDays, dayOfWeek, isIsoDate, utcToZonedTime } from "@/lib/dates";
import { isOverdue } from "@/lib/task-display";
import {
  occurrencesOn,
  timesOverlap,
  type ClassOccurrence,
  type ScheduleLike,
} from "@/lib/timetable";

/**
 * Pure calendar logic (PROJECT_SCOPE.md Feature 4): date ranges for each view,
 * navigation, and merging classes and tasks into per-day entries. Dates are
 * "YYYY-MM-DD" in the student's time zone.
 */

export const CALENDAR_VIEWS = ["day", "week", "month"] as const;
export type CalendarView = (typeof CALENDAR_VIEWS)[number];

export type CalendarTask = {
  id: string;
  title: string;
  type: "assignment" | "test" | "examination" | "project" | "other";
  status: "pending" | "completed";
  dueAt: Date;
  courseName: string | null;
};

export type TaskEntry = CalendarTask & {
  kind: "task";
  date: string;
  time: string;
  overdue: boolean;
};
export type ClassEntry = ClassOccurrence & { kind: "class" };

/** One row in a day: a task, or a group of classes that overlap (shown side by side). */
export type DayRow =
  | { kind: "task"; time: string; task: TaskEntry }
  | { kind: "classes"; time: string; classes: ClassEntry[] };

export type CalendarDay = {
  date: string;
  rows: DayRow[];
  taskCount: number;
  classCount: number;
};

/** Monday of the week containing `date`. */
export function startOfWeek(date: string): string {
  return addDays(date, -dayOfWeek(date));
}

export function startOfMonth(date: string): string {
  return `${date.slice(0, 7)}-01`;
}

/** Same day `months` later, clamped to the month's last day (31 Jan + 1 → 28/29 Feb). */
export function addMonths(date: string, months: number): string {
  const [y, m, d] = date.split("-").map(Number);
  const target = new Date(Date.UTC(y, m - 1 + months, 1));
  const lastDay = new Date(
    Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0),
  ).getUTCDate();
  target.setUTCDate(Math.min(d, lastDay));
  return target.toISOString().slice(0, 10);
}

/** Inclusive dates shown by a view. Month view shows whole weeks (Mon–Sun). */
export function viewRange(view: CalendarView, date: string): { start: string; end: string } {
  if (view === "day") return { start: date, end: date };
  if (view === "week") {
    const start = startOfWeek(date);
    return { start, end: addDays(start, 6) };
  }
  const first = startOfMonth(date);
  const last = addDays(addMonths(first, 1), -1);
  return { start: startOfWeek(first), end: addDays(startOfWeek(last), 6) };
}

/** The date reached by "previous" (-1) or "next" (+1) in a view. */
export function stepDate(view: CalendarView, date: string, direction: -1 | 1): string {
  if (view === "day") return addDays(date, direction);
  if (view === "week") return addDays(date, 7 * direction);
  return addMonths(date, direction);
}

export function datesBetween(start: string, end: string): string[] {
  const dates: string[] = [];
  for (let date = start; date <= end; date = addDays(date, 1)) dates.push(date);
  return dates;
}

/** Reads `view` and `date` from the URL, falling back to `null` (auto) and today. */
export function parseCalendarParams(
  params: { view?: string | string[]; date?: string | string[] },
  today: string,
): { view: CalendarView | null; date: string } {
  const view = CALENDAR_VIEWS.find((v) => v === params.view) ?? null;
  const date = typeof params.date === "string" && isIsoDate(params.date) ? params.date : today;
  return { view, date };
}

/** Builds each day's rows: tasks and class groups, in time order. */
export function buildCalendarDays(
  dates: string[],
  schedules: ScheduleLike[],
  tasks: CalendarTask[],
  timeZone: string,
  now: Date,
): CalendarDay[] {
  const tasksByDate = new Map<string, TaskEntry[]>();
  for (const task of tasks) {
    const local = utcToZonedTime(task.dueAt, timeZone);
    const entry: TaskEntry = {
      ...task,
      kind: "task",
      date: local.date,
      time: local.time,
      overdue: isOverdue(task, now),
    };
    tasksByDate.set(local.date, [...(tasksByDate.get(local.date) ?? []), entry]);
  }

  return dates.map((date) => {
    const classes: ClassEntry[] = occurrencesOn(date, schedules).map((occurrence) => ({
      ...occurrence,
      kind: "class",
    }));
    const dayTasks = tasksByDate.get(date) ?? [];

    const rows: DayRow[] = [
      ...groupOverlapping(classes).map((group): DayRow => ({
        kind: "classes",
        time: group[0].startTime,
        classes: group,
      })),
      ...dayTasks.map((task): DayRow => ({ kind: "task", time: task.time, task })),
    ].sort((a, b) => a.time.localeCompare(b.time) || (a.kind === "task" ? 1 : -1));

    return { date, rows, taskCount: dayTasks.length, classCount: classes.length };
  });
}

/** Groups start-sorted classes into runs that overlap one another. */
function groupOverlapping(classes: ClassEntry[]): ClassEntry[][] {
  const groups: ClassEntry[][] = [];
  for (const entry of classes) {
    const slot = { dayOfWeek: 0, startTime: entry.startTime, endTime: entry.endTime };
    const current = groups.at(-1);
    if (
      current?.some((other) =>
        timesOverlap({ dayOfWeek: 0, startTime: other.startTime, endTime: other.endTime }, slot),
      )
    ) {
      current.push(entry);
    } else {
      groups.push([entry]);
    }
  }
  return groups;
}
