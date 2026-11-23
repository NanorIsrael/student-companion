import { utcToZonedTime } from "@/lib/dates";
import type { TaskFormValues } from "@/lib/validation/task";
import type { TaskDetail } from "@/server/tasks/task-service";

/** A new task: the profile's default reminder (if any) is pre-filled (scope Feature 5). */
export function newTaskFormValues(defaultReminderOffsetMinutes: number | null): TaskFormValues {
  return {
    title: "",
    description: "",
    type: "assignment",
    priority: "medium",
    courseId: "",
    dueDate: "",
    dueTime: "",
    reminders:
      defaultReminderOffsetMinutes === null
        ? []
        : [{ option: String(defaultReminderOffsetMinutes), at: "", fromDefault: "1" }],
  };
}

/**
 * An existing task. Only reminders still to come are editable: sent ones are
 * history, and past ones would fail the "already passed" check on save.
 */
export function taskToFormValues(task: TaskDetail, timeZone: string, now: Date): TaskFormValues {
  const due = utcToZonedTime(task.dueAt, timeZone);
  return {
    title: task.title,
    description: task.description ?? "",
    type: task.type,
    priority: task.priority,
    courseId: task.courseId ?? "",
    dueDate: due.date,
    dueTime: due.time,
    reminders: task.reminders
      .filter(
        (reminder) =>
          (reminder.status === "pending" || reminder.status === "cancelled") &&
          reminder.remindAt.getTime() > now.getTime(),
      )
      .map((reminder) => {
        if (reminder.offsetMinutes !== null) {
          return { option: String(reminder.offsetMinutes), at: "", fromDefault: "" };
        }
        const at = utcToZonedTime(reminder.remindAt, timeZone);
        return { option: "custom", at: `${at.date}T${at.time}`, fromDefault: "" };
      }),
  };
}
