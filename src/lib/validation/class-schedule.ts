import { z } from "zod";
import { isIsoDate, isTime } from "@/lib/dates";
import { findInternalOverlaps } from "@/lib/timetable";

/**
 * Validation for the class form (PROJECT_SCOPE.md Feature 2). The form mirrors
 * these limits with HTML attributes; the server always re-validates.
 */

export const COURSE_NAME_MAX = 120;
export const COURSE_CODE_MAX = 20;
export const VENUE_MAX = 120;
export const MAX_SLOTS = 10;

const optionalText = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label} must be at most ${max} characters.`)
    .transform((value) => (value === "" ? null : value));

const slotSchema = z
  .object({
    dayOfWeek: z.coerce.number().int().min(0).max(6, "Choose a day."),
    startTime: z.string().refine(isTime, "Enter a start time."),
    endTime: z.string().refine(isTime, "Enter an end time."),
  })
  .refine((slot) => slot.endTime > slot.startTime, {
    message: "End time must be after the start time.",
    path: ["endTime"],
  });

export const classScheduleSchema = z
  .object({
    courseName: z
      .string()
      .trim()
      .min(1, "Enter the course name.")
      .max(COURSE_NAME_MAX, `Use at most ${COURSE_NAME_MAX} characters.`),
    courseCode: optionalText(COURSE_CODE_MAX, "Course code"),
    venue: optionalText(VENUE_MAX, "Venue"),
    startDate: z.string().refine(isIsoDate, "Enter the first day of classes."),
    endDate: z.string().refine(isIsoDate, "Enter the last day of classes."),
    slots: z
      .array(slotSchema)
      .min(1, "Add at least one weekly class time.")
      .max(MAX_SLOTS, `Add at most ${MAX_SLOTS} class times.`),
  })
  .refine((data) => data.endDate >= data.startDate, {
    message: "The end date must be on or after the start date.",
    path: ["endDate"],
  })
  .superRefine((data, ctx) => {
    for (const [, second] of findInternalOverlaps(data.slots)) {
      ctx.addIssue({
        code: "custom",
        message: "This time overlaps another time for the same class.",
        path: ["slots", second, "startTime"],
      });
    }
  });

export type ClassScheduleInput = z.infer<typeof classScheduleSchema>;

/** Raw form values, kept so the form can be re-rendered after an error. */
export type ClassFormValues = {
  courseName: string;
  courseCode: string;
  venue: string;
  startDate: string;
  endDate: string;
  slots: { dayOfWeek: string; startTime: string; endTime: string }[];
};

/** Reads the class form. Slot fields repeat once per row (slotDay, slotStart, slotEnd). */
export function readClassForm(formData: FormData): ClassFormValues {
  const text = (key: string) => {
    const value = formData.get(key);
    return typeof value === "string" ? value : "";
  };
  const all = (key: string) =>
    formData.getAll(key).map((value) => (typeof value === "string" ? value : ""));

  const days = all("slotDay");
  const starts = all("slotStart");
  const ends = all("slotEnd");

  return {
    courseName: text("courseName"),
    courseCode: text("courseCode"),
    venue: text("venue"),
    startDate: text("startDate"),
    endDate: text("endDate"),
    slots: days.map((day, i) => ({
      dayOfWeek: day,
      startTime: starts[i] ?? "",
      endTime: ends[i] ?? "",
    })),
  };
}

/** Field errors keyed by path, e.g. "courseName", "slots.1.endTime", "slots". */
export function classFieldErrors(error: z.ZodError): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "form";
    errors[key] ??= issue.message;
  }
  return errors;
}
