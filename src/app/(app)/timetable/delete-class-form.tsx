"use client";

import { useActionState, useState } from "react";
import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { deleteClassAction, type DeleteClassState } from "@/server/classes/actions";

/** Two-step delete: the first click asks for confirmation. */
export function DeleteClassForm({
  scheduleId,
  courseName,
}: {
  scheduleId: string;
  courseName: string;
}) {
  const [state, formAction] = useActionState<DeleteClassState>(
    deleteClassAction.bind(null, scheduleId),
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
        Delete class
      </button>
    );
  }

  return (
    <form action={formAction} className="flex flex-col gap-3">
      <FormMessage status={state.error ? "error" : "idle"} message={state.error} />
      <p className="text-sm">
        Delete <strong>{courseName}</strong> and all its weekly times? This can&apos;t be undone.
      </p>
      <div className="flex flex-wrap gap-3">
        <SubmitButton variant="danger" pendingLabel="Deleting…">
          Yes, delete class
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
