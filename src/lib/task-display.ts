import { daysBetween, utcToZonedTime } from "@/lib/dates";
import { REMINDER_PRESETS } from "@/lib/validation/account";

/**
 * Display rules for tasks, shared by the task list, task page, calendar and
 * dashboard. Types are told apart by label and icon, never by colour alone.
 */

export const TASK_TYPE_META = {
  assignment: {
    label: "Assignment",
    icon: "📝",
    badge: "bg-indigo-100 text-indigo-900 dark:bg-indigo-500/20 dark:text-indigo-200",
  },
  test: {
    label: "Test",
    icon: "✏️",
    badge: "bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-200",
  },
  examination: {
    label: "Exam",
    icon: "🎓",
    badge: "bg-rose-100 text-rose-900 dark:bg-rose-500/20 dark:text-rose-200",
  },
  project: {
    label: "Project",
    icon: "🧩",
    badge: "bg-emerald-100 text-emerald-900 dark:bg-emerald-500/20 dark:text-emerald-200",
  },
  other: {
    label: "Other",
    icon: "📌",
    badge: "bg-slate-200 text-slate-900 dark:bg-slate-500/20 dark:text-slate-200",
  },
} as const;

export const TASK_PRIORITY_LABELS = { low: "Low", medium: "Medium", high: "High" } as const;

/** Pending and past its due time. Derived, never stored (scope Feature 3). */
export function isOverdue(task: { status: string; dueAt: Date }, now: Date): boolean {
  return task.status === "pending" && task.dueAt.getTime() <= now.getTime();
}

/** "Overdue", "Due today", "Due tomorrow", "Due in 3 days", "Completed" … */
export function dueStatusLabel(
  task: { status: string; dueAt: Date },
  now: Date,
  timeZone: string,
): string {
  if (task.status === "completed") return "Completed";
  if (isOverdue(task, now)) return "Overdue";
  const days = daysBetween(
    utcToZonedTime(now, timeZone).date,
    utcToZonedTime(task.dueAt, timeZone).date,
  );
  if (days === 0) return "Due today";
  if (days === 1) return "Due tomorrow";
  return `Due in ${days} days`;
}

/** "1 day before", or null for a custom reminder. */
export function reminderPresetLabel(offsetMinutes: number | null): string | null {
  if (offsetMinutes === null) return null;
  return (
    REMINDER_PRESETS.find((preset) => preset.minutes === offsetMinutes)?.label ??
    `${offsetMinutes} minutes before`
  );
}
