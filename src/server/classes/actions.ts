"use server";

import { redirect } from "next/navigation";
import { db } from "@/db";
import type { ScheduleOverlap } from "@/lib/timetable";
import {
  classFieldErrors,
  classScheduleSchema,
  readClassForm,
  type ClassFormValues,
} from "@/lib/validation/class-schedule";
import { isNextControlFlowError } from "@/server/auth/errors";
import { requireUser } from "@/server/auth/session";
import {
  ClassNotFoundError,
  createSchedule,
  deleteSchedule,
  findOverlaps,
  updateSchedule,
} from "./class-service";

export type ClassFormState = {
  /** "warning": the class clashes with another; the student may save anyway. */
  status: "idle" | "error" | "warning";
  message?: string;
  fieldErrors?: Record<string, string>;
  values?: ClassFormValues;
  overlaps?: ScheduleOverlap[];
  /** Changes on every response so the form re-mounts with the returned values. */
  version: number;
};

const GENERIC_ERROR = "Something went wrong. Please try again.";

/**
 * Creates (no `scheduleId`) or updates a class. The clicked button's `intent`
 * is "save" or "save-and-add", with a "-confirmed" suffix once the student
 * has seen the overlap warning and chosen to save anyway.
 */
export async function saveClassAction(
  scheduleId: string | null,
  _prev: ClassFormState,
  formData: FormData,
): Promise<ClassFormState> {
  const user = await requireUser();
  const values = readClassForm(formData);
  const version = Date.now();

  const parsed = classScheduleSchema.safeParse(values);
  if (!parsed.success) {
    return {
      status: "error",
      message: "Please fix the highlighted fields.",
      fieldErrors: classFieldErrors(parsed.error),
      values,
      version,
    };
  }

  const intent = String(formData.get("intent") ?? "save");
  const confirmed = intent.endsWith("-confirmed");
  const addAnother = intent.startsWith("save-and-add");

  try {
    if (!confirmed) {
      const overlaps = await findOverlaps(db, user.id, parsed.data, scheduleId ?? undefined);
      if (overlaps.length > 0) return { status: "warning", values, overlaps, version };
    }

    if (scheduleId) await updateSchedule(db, user.id, scheduleId, parsed.data);
    else await createSchedule(db, user.id, parsed.data);
  } catch (error) {
    if (isNextControlFlowError(error)) throw error;
    if (error instanceof ClassNotFoundError) {
      return { status: "error", message: "This class no longer exists.", values, version };
    }
    console.error("Saving class failed", error);
    return { status: "error", message: GENERIC_ERROR, values, version };
  }

  const course = encodeURIComponent(parsed.data.courseName);
  if (formData.get("flow") === "setup") {
    // Onboarding: stay in setup, keeping the term dates for the next class.
    const { startDate, endDate } = parsed.data;
    redirect(
      addAnother
        ? `/welcome/classes?added=${course}&n=${version}&start=${startDate}&end=${endDate}`
        : "/welcome/deadline",
    );
  }
  // `n` gives each "add another" visit a fresh form, even for the same course name.
  redirect(
    addAnother ? `/timetable/new?added=${course}&n=${version}` : `/timetable?saved=${course}`,
  );
}

export type DeleteClassState = { error?: string };

/** Bound to the class id and used with useActionState (works without JavaScript too). */
export async function deleteClassAction(scheduleId: string): Promise<DeleteClassState> {
  const user = await requireUser();
  try {
    await deleteSchedule(db, user.id, scheduleId);
  } catch (error) {
    if (!(error instanceof ClassNotFoundError)) {
      console.error("Deleting class failed", error);
      return { error: GENERIC_ERROR };
    }
    // Already gone: carry on to the timetable.
  }
  redirect("/timetable?deleted=1");
}
