"use client";

import { useActionState, useState } from "react";
import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { deleteTaskAction, type DeleteTaskState } from "@/server/tasks/actions";

/** Two-step delete: the first click asks for confirmation. */
export function DeleteTaskForm({ taskId, title }: { taskId: string; title: string }) {
  const [state, formAction] = useActionState<DeleteTaskState>(
    deleteTaskAction.bind(null, taskId),
    {},
  );
  const [confirming, setConfirming] = useState(false);

  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className="inline-flex min-h-11 items-center justify-center rounded-lg border border-danger/40 px-4 text-sm font-semibold text-danger hover:bg-danger/10 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
      >
        Delete task
      </button>
    );
  }

  return (
    <form action={formAction} className="flex flex-col gap-3">
      <FormMessage status={state.error ? "error" : "idle"} message={state.error} />
      <p className="text-sm">
        Delete <strong>{title}</strong> and its reminders? This can&apos;t be undone.
      </p>
      <div className="flex flex-wrap gap-3">
        <SubmitButton variant="danger" pendingLabel="Deleting…">
          Yes, delete task
        </SubmitButton>
        <button
          type="button"
          onClick={() => setConfirming(false)}
          className="inline-flex min-h-11 items-center justify-center rounded-lg px-4 text-sm font-semibold text-muted hover:text-foreground"
        >
          Keep it
        </button>
      </div>
    </form>
  );
}
