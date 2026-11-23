"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import type { FormState } from "@/lib/form-state";
import { REMINDER_PRESETS } from "@/lib/validation/account";
import { resolveTaskTimes, taskFieldErrors, taskSchema } from "@/lib/validation/task";
import { requireUser } from "@/server/auth/session";
import { createTask } from "@/server/tasks/task-service";
import { completeOnboarding, dismissChecklist, setDefaultReminder } from "./onboarding-service";

const PRESET_VALUES = REMINDER_PRESETS.map((preset) => String(preset.minutes));

/** "Skip setup" (any step): the dashboard checklist picks up what's left. */
export async function skipOnboardingAction(): Promise<void> {
  const user = await requireUser();
  await completeOnboarding(db, user.id);
  redirect("/dashboard");
}

/**
 * Step 3, "What's due next?": an optional quick-add task and an optional
 * default reminder. Both blank is fine (same as skipping).
 */
export async function finishOnboardingAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireUser();
  const text = (key: string) => {
    const value = formData.get(key);
    return typeof value === "string" ? value : "";
  };
  const values = {
    title: text("title"),
    dueDate: text("dueDate"),
    dueTime: text("dueTime"),
    defaultReminder: text("defaultReminder"),
  };

  const reminder = PRESET_VALUES.includes(values.defaultReminder)
    ? Number(values.defaultReminder)
    : null;
  const wantsTask = values.title.trim() !== "" || values.dueDate !== "";

  let task = null;
  if (wantsTask) {
    const parsed = taskSchema.safeParse({
      title: values.title,
      description: "",
      type: "assignment",
      priority: "medium",
      courseId: "",
      dueDate: values.dueDate,
      dueTime: values.dueTime,
      // The new default applies to this task too; dropped silently if already past.
      reminders: reminder === null ? [] : [{ option: String(reminder), at: "", fromDefault: "1" }],
    });
    if (!parsed.success) {
      return { status: "error", fieldErrors: taskFieldErrors(parsed.error), values };
    }
    const resolved = resolveTaskTimes(parsed.data, user.timezone, new Date());
    if (!resolved.ok) return { status: "error", fieldErrors: resolved.fieldErrors, values };
    task = resolved.data;
  }

  try {
    if (reminder !== null) await setDefaultReminder(db, user.id, reminder);
    if (task) await createTask(db, user.id, task);
    await completeOnboarding(db, user.id);
  } catch (error) {
    console.error("Finishing onboarding failed", error);
    return { status: "error", message: "Something went wrong. Please try again.", values };
  }
  redirect("/dashboard?welcome=1");
}

export async function dismissChecklistAction(): Promise<void> {
  const user = await requireUser();
  await dismissChecklist(db, user.id);
  refresh();
}
