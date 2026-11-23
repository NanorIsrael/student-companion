import { z } from "zod";
import { isValidTimeZone } from "@/lib/timezones";

/**
 * Validation rules for authentication and profile forms. Used by server
 * actions; the forms mirror the same limits with HTML constraint attributes.
 */

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;
export const NAME_MAX_LENGTH = 120;

/** Reminder presets in minutes before the due time (Feature 5). */
export const REMINDER_PRESETS = [
  { minutes: 0, label: "At due time" },
  { minutes: 15, label: "15 minutes before" },
  { minutes: 60, label: "1 hour before" },
  { minutes: 1440, label: "1 day before" },
  { minutes: 2880, label: "2 days before" },
  { minutes: 10080, label: "1 week before" },
] as const;

const presetMinutes: number[] = REMINDER_PRESETS.map((preset) => preset.minutes);

const email = z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address."));

const password = z
  .string()
  .min(PASSWORD_MIN_LENGTH, `Use at least ${PASSWORD_MIN_LENGTH} characters.`)
  .max(PASSWORD_MAX_LENGTH, `Use at most ${PASSWORD_MAX_LENGTH} characters.`);

const fullName = z
  .string()
  .trim()
  .min(1, "Enter your name.")
  .max(NAME_MAX_LENGTH, `Use at most ${NAME_MAX_LENGTH} characters.`);

const timezone = z.string().trim().refine(isValidTimeZone, "Choose a valid time zone.");

export const registerSchema = z.object({
  name: fullName,
  email,
  password,
  // Detected in the browser; fall back to UTC if detection fails.
  timezone: z
    .string()
    .trim()
    .transform((value) => (isValidTimeZone(value) ? value : "UTC")),
});

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "Enter your password."),
});

export const forgotPasswordSchema = z.object({ email });

export const resetPasswordSchema = z
  .object({
    token: z.string().min(1, "This reset link is invalid."),
    password,
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export const profileSchema = z.object({
  name: fullName,
  timezone,
  /** Empty string = no default reminder. */
  defaultReminderOffsetMinutes: z
    .string()
    .transform((value) => (value === "" ? null : Number(value)))
    .refine(
      (value) => value === null || presetMinutes.includes(value),
      "Choose a reminder option.",
    ),
  emailRemindersEnabled: z
    .string()
    .optional()
    .transform((value) => value === "on"),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password."),
    newPassword: password,
    confirmPassword: z.string(),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export const deleteAccountSchema = z.object({
  password: z.string().min(1, "Enter your password to confirm."),
});

/** Field-level errors keyed by input name, for displaying next to each field. */
export type FieldErrors = Partial<Record<string, string>>;

export function toFieldErrors(error: z.ZodError): FieldErrors {
  const errors: FieldErrors = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    errors[key] ??= issue.message;
  }
  return errors;
}
