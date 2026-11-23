"use client";

import { useActionState } from "react";
import { FormField, inputClass } from "@/components/forms/form-field";
import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { initialFormState } from "@/lib/form-state";
import { REMINDER_PRESETS } from "@/lib/validation/account";
import { TITLE_MAX } from "@/lib/validation/task";
import { finishOnboardingAction } from "@/server/onboarding/actions";

export function DeadlineForm({
  currentDefaultReminder,
}: {
  currentDefaultReminder: number | null;
}) {
  const [state, formAction] = useActionState(finishOnboardingAction, initialFormState);
  const values = state.values ?? {
    title: "",
    dueDate: "",
    dueTime: "",
    defaultReminder: currentDefaultReminder?.toString() ?? "",
  };
  const errors = state.fieldErrors ?? {};

  return (
    <form action={formAction} className="flex flex-col gap-6" noValidate>
      <FormMessage status={state.status} message={state.message} />

      <fieldset className="flex flex-col gap-4 rounded-xl border border-line bg-surface p-4 sm:p-6">
        <legend className="px-1 text-sm font-semibold">Next deadline</legend>
        <FormField
          label="Title"
          name="title"
          maxLength={TITLE_MAX}
          autoComplete="off"
          placeholder="e.g. Statistics assignment 1"
          defaultValue={values.title}
          error={errors.title}
        />
        <div className="grid grid-cols-2 gap-3">
          <FormField
            label="Due date"
            name="dueDate"
            type="date"
            defaultValue={values.dueDate}
            error={errors.dueDate}
          />
          <FormField
            label="Time"
            name="dueTime"
            type="time"
            defaultValue={values.dueTime}
            error={errors.dueTime}
            hint="Blank means 23:59."
          />
        </div>
        {errors["reminders.0"] ? (
          <p className="text-sm text-danger">{errors["reminders.0"]}</p>
        ) : null}
      </fieldset>

      <div className="flex flex-col gap-1.5 rounded-xl border border-line bg-surface p-4 sm:p-6">
        <label htmlFor="defaultReminder" className="text-sm font-semibold">
          Email me before deadlines
        </label>
        <select
          id="defaultReminder"
          name="defaultReminder"
          defaultValue={values.defaultReminder}
          aria-describedby="defaultReminder-hint"
          className={inputClass}
        >
          <option value="">No default reminder</option>
          {REMINDER_PRESETS.map((preset) => (
            <option key={preset.minutes} value={preset.minutes}>
              {preset.label}
            </option>
          ))}
        </select>
        <p id="defaultReminder-hint" className="text-xs text-muted">
          Added to every new task (and the one above). You can change it per task or in your
          profile.
        </p>
      </div>

      <SubmitButton pendingLabel="Finishing…" fullWidth>
        Finish setup
      </SubmitButton>
    </form>
  );
}
