"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import {
  readTaskForm,
  resolveTaskTimes,
  taskFieldErrors,
  taskSchema,
  type TaskFormValues,
} from "@/lib/validation/task";
import { isNextControlFlowError } from "@/server/auth/errors";
import { requireUser } from "@/server/auth/session";
import {
  CourseNotFoundError,
  createTask,
  deleteTask,
  setTaskCompleted,
  TaskNotFoundError,
  updateTask,
} from "./task-service";

export type TaskFormState = {
  status: "idle" | "error";
  message?: string;
  fieldErrors?: Record<string, string>;
  values?: TaskFormValues;
  /** Changes on every response so the form re-mounts with the returned values. */
  version: number;
};

const GENERIC_ERROR = "Something went wrong. Please try again.";
const FIX_FIELDS = "Please fix the highlighted fields.";

/** Creates (no `taskId`) or updates a task. */
export async function saveTaskAction(
  taskId: string | null,
  _prev: TaskFormState,
  formData: FormData,
): Promise<TaskFormState> {
  const user = await requireUser();
  const values = readTaskForm(formData);
  const version = Date.now();

  const parsed = taskSchema.safeParse(values);
  if (!parsed.success) {
    const fieldErrors = taskFieldErrors(parsed.error);
    return { status: "error", message: FIX_FIELDS, fieldErrors, values, version };
  }

  const resolved = resolveTaskTimes(parsed.data, user.timezone, new Date());
  if (!resolved.ok) {
    return {
      status: "error",
      message: FIX_FIELDS,
      fieldErrors: resolved.fieldErrors,
      values,
      version,
    };
  }

  let savedId: string;
  try {
    if (taskId) {
      await updateTask(db, user.id, taskId, resolved.data);
      savedId = taskId;
    } else {
      savedId = await createTask(db, user.id, resolved.data);
    }
  } catch (error) {
    if (isNextControlFlowError(error)) throw error;
    if (error instanceof TaskNotFoundError) {
      return { status: "error", message: "This task no longer exists.", values, version };
    }
    if (error instanceof CourseNotFoundError) {
      return {
        status: "error",
        message: FIX_FIELDS,
        fieldErrors: { courseId: "That course no longer exists. Choose another." },
        values,
        version,
      };
    }
    console.error("Saving task failed", error);
    return { status: "error", message: GENERIC_ERROR, values, version };
  }

  redirect(taskId ? `/tasks/${savedId}?saved=1` : "/tasks?added=1");
}

/** Marks a task completed or reopens it, then re-renders the current page. */
export async function setTaskCompletedAction(taskId: string, completed: boolean): Promise<void> {
  const user = await requireUser();
  try {
    await setTaskCompleted(db, user.id, taskId, completed);
  } catch (error) {
    // A task deleted in another tab simply disappears on refresh.
    if (!(error instanceof TaskNotFoundError)) throw error;
  }
  refresh();
}

export type DeleteTaskState = { error?: string };

export async function deleteTaskAction(taskId: string): Promise<DeleteTaskState> {
  const user = await requireUser();
  try {
    await deleteTask(db, user.id, taskId);
  } catch (error) {
    if (!(error instanceof TaskNotFoundError)) {
      console.error("Deleting task failed", error);
      return { error: GENERIC_ERROR };
    }
  }
  redirect("/tasks?deleted=1");
}
