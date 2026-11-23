"use client";

import { useActionState, useState } from "react";
import { FormField } from "@/components/forms/form-field";
import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { initialFormState } from "@/lib/form-state";
import { deleteAccountAction } from "@/server/account/actions";

/** Two-step deletion: reveal the form, then confirm with the password. */
export function DeleteAccountForm() {
  const [state, formAction] = useActionState(deleteAccountAction, initialFormState);
  const [confirming, setConfirming] = useState(false);

  if (!confirming && state.status === "idle") {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className="inline-flex min-h-11 items-center justify-center rounded-lg border border-danger/50 px-4 text-sm font-semibold text-danger hover:bg-danger/10 focus-visible:ring-2 focus-visible:ring-danger focus-visible:outline-none"
      >
        Delete my account…
      </button>
    );
  }

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <FormMessage status={state.status} message={state.message} />
      <FormField
        label="Enter your password to confirm"
        name="password"
        type="password"
        autoComplete="current-password"
        required
        autoFocus
        error={state.fieldErrors?.password}
      />
      <div className="flex flex-wrap gap-3">
        <SubmitButton variant="danger" pendingLabel="Deleting…">
          Permanently delete account
        </SubmitButton>
        <button
          type="button"
          onClick={() => setConfirming(false)}
          className="inline-flex min-h-11 items-center justify-center rounded-lg px-4 text-sm font-semibold text-muted hover:text-foreground"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
