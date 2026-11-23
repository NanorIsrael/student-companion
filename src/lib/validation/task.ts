import { z } from "zod";
import { isIsoDate, isTime, zonedTimeToUtc } from "@/lib/dates";
import { REMINDER_PRESETS } from "@/lib/validation/account";

/**
 * Validation for the task form (PROJECT_SCOPE.md Features 3 and 5).
 *
 * Two stages: `taskSchema` checks the shape of the form (pure, shared with
 * tests), then `resolveTaskTimes` converts wall-clock times in the student's
 * time zone to UTC and applies the rules that depend on "now".
 */

export const TASK_TYPES = ["assignment", "test", "examination", "project", "other"] as const;
export const TASK_PRIORITIES = ["low", "medium", "high"] as const;
export const TITLE_MAX = 200;
export const DESCRIPTION_MAX = 5000;
export const MAX_REMINDERS = 3;
/** Quick add only asks for a date; the time defaults to the end of the day. */
export const DEFAULT_DUE_TIME = "23:59";

const PRESET_MINUTES = REMINDER_PRESETS.map((preset) => String(preset.minutes));
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const reminderSchema = z
  .object({
    /** A preset offset in minutes ("1440"), or "custom". */
    option: z.string(),
    /** datetime-local value "YYYY-MM-DDTHH:MM"; only used for "custom". */
    at: z.string(),
    /** "1" when pre-filled from the profile's default reminder and left unchanged. */
    fromDefault: z.string().transform((value) => value === "1"),
  })
  .superRefine((reminder, ctx) => {
    if (reminder.option === "custom") {
      const [date = "", time = ""] = reminder.at.split("T");
      if (!isIsoDate(date) || !isTime(time)) {
        ctx.addIssue({
          code: "custom",
          message: "Enter the reminder date and time.",
          path: ["at"],
        });
      }
    } else if (!PRESET_MINUTES.includes(reminder.option)) {
      ctx.addIssue({ code: "custom", message: "Choose a reminder.", path: ["option"] });
    }
  });

export const taskSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Enter a title.")
    .max(TITLE_MAX, `Use at most ${TITLE_MAX} characters.`),
  description: z
    .string()
    .trim()
    .max(DESCRIPTION_MAX, `Use at most ${DESCRIPTION_MAX} characters.`)
    .transform((value) => (value === "" ? null : value)),
  type: z.enum(TASK_TYPES, "Choose a type.").catch("assignment"),
  priority: z.enum(TASK_PRIORITIES, "Choose a priority.").catch("medium"),
  courseId: z
    .string()
    .refine((value) => value === "" || UUID_PATTERN.test(value), "Choose a course.")
    .transform((value) => (value === "" ? null : value)),
  dueDate: z.string().refine(isIsoDate, "Enter the due date."),
  dueTime: z
    .string()
    .transform((value) => (value === "" ? DEFAULT_DUE_TIME : value))
    .refine(isTime, "Enter a valid time."),
  reminders: z.array(reminderSchema).max(MAX_REMINDERS, `Add at most ${MAX_REMINDERS} reminders.`),
});

export type TaskFormInput = z.infer<typeof taskSchema>;

/** What the task service stores. Instants are UTC. */
export type TaskWrite = Omit<TaskFormInput, "dueDate" | "dueTime" | "reminders"> & {
  dueAt: Date;
  reminders: { remindAt: Date; offsetMinutes: number | null }[];
};

/** Raw form values, kept so the form can be re-rendered after an error. */
export type TaskFormValues = {
  title: string;
  description: string;
  type: string;
  priority: string;
  courseId: string;
  dueDate: string;
  dueTime: string;
  reminders: { option: string; at: string; fromDefault: string }[];
};

export function readTaskForm(formData: FormData): TaskFormValues {
  const text = (key: string) => {
    const value = formData.get(key);
    return typeof value === "string" ? value : "";
  };
  const all = (key: string) =>
    formData.getAll(key).map((value) => (typeof value === "string" ? value : ""));
  const options = all("reminderOption");
  const ats = all("reminderAt");
  const fromDefaults = all("reminderDefault");

  return {
    title: text("title"),
    description: text("description"),
    type: text("type"),
    priority: text("priority"),
    courseId: text("courseId"),
    dueDate: text("dueDate"),
    dueTime: text("dueTime"),
    reminders: options.map((option, i) => ({
      option,
      at: ats[i] ?? "",
      fromDefault: fromDefaults[i] ?? "",
    })),
  };
}

export type ResolveResult =
  { ok: true; data: TaskWrite } | { ok: false; fieldErrors: Record<string, string> };

/**
 * Converts the due date and reminders to UTC instants and checks reminder rules:
 * not in the past, not after the due time, no two at the same moment.
 *
 * A reminder pre-filled from the default that can't be scheduled (for example
 * "1 day before" on a task due in two hours) is dropped silently, so quick
 * capture never fails because of a preference; reminders the student chose
 * show an error instead.
 */
export function resolveTaskTimes(input: TaskFormInput, timeZone: string, now: Date): ResolveResult {
  const dueAt = zonedTimeToUtc(input.dueDate, input.dueTime, timeZone);
  const fieldErrors: Record<string, string> = {};
  const reminders: TaskWrite["reminders"] = [];
  const seen = new Set<number>();

  input.reminders.forEach((reminder, index) => {
    const offsetMinutes = reminder.option === "custom" ? null : Number(reminder.option);
    const remindAt =
      offsetMinutes === null
        ? zonedTimeToUtc(...(reminder.at.split("T") as [string, string]), timeZone)
        : new Date(dueAt.getTime() - offsetMinutes * 60_000);

    let error: string | null = null;
    if (remindAt.getTime() <= now.getTime()) error = "This reminder time has already passed.";
    else if (remindAt.getTime() > dueAt.getTime()) error = "Reminders must be before the due time.";
    else if (seen.has(remindAt.getTime())) error = "Another reminder is set for the same time.";

    if (error) {
      if (!reminder.fromDefault) fieldErrors[`reminders.${index}`] = error;
      return;
    }
    seen.add(remindAt.getTime());
    reminders.push({ remindAt, offsetMinutes });
  });

  if (Object.keys(fieldErrors).length > 0) return { ok: false, fieldErrors };

  return {
    ok: true,
    data: {
      title: input.title,
      description: input.description,
      type: input.type,
      priority: input.priority,
      courseId: input.courseId,
      dueAt,
      reminders,
    },
  };
}

/** Field errors keyed by path, e.g. "title", "reminders.1.at". */
export function taskFieldErrors(error: z.ZodError): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "form";
    errors[key] ??= issue.message;
  }
  return errors;
}
