"use client";

import { useActionState } from "react";
import { FormField, inputClass } from "@/components/forms/form-field";
import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { initialFormState } from "@/lib/form-state";
import { NAME_MAX_LENGTH, REMINDER_PRESETS } from "@/lib/validation/account";
import type { Profile } from "@/server/account/account-service";
import { updateProfileAction } from "@/server/account/actions";

type ProfileFormProps = {
  profile: Profile;
  timeZones: string[];
};

export function ProfileForm({ profile, timeZones }: ProfileFormProps) {
  const [state, formAction] = useActionState(updateProfileAction, initialFormState);

  // After a submit, show what was submitted; otherwise the saved profile.
  const values = state.values ?? {
    name: profile.name,
    timezone: profile.timezone,
    defaultReminderOffsetMinutes: profile.defaultReminderOffsetMinutes?.toString() ?? "",
    emailRemindersEnabled: profile.emailRemindersEnabled ? "on" : "",
  };

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <FormMessage status={state.status} message={state.message} />

      <FormField
        label="Full name"
        name="name"
        autoComplete="name"
        required
        maxLength={NAME_MAX_LENGTH}
        defaultValue={values.name}
        error={state.fieldErrors?.name}
      />

      <div className="flex flex-col gap-1.5">
        <label htmlFor="timezone" className="text-sm font-medium">
          Time zone
        </label>
        <select
          id="timezone"
          name="timezone"
          defaultValue={values.timezone}
          className={inputClass}
          aria-describedby="timezone-hint"
        >
          {timeZones.map((zone) => (
            <option key={zone} value={zone}>
              {zone.replaceAll("_", " ")}
            </option>
          ))}
        </select>
        <p id="timezone-hint" className="text-xs text-muted">
          Deadlines, classes and reminder emails use this time zone.
        </p>
        {state.fieldErrors?.timezone ? (
          <p className="text-sm text-danger">{state.fieldErrors.timezone}</p>
        ) : null}
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="defaultReminderOffsetMinutes" className="text-sm font-medium">
          Default reminder for new tasks
        </label>
        <select
          id="defaultReminderOffsetMinutes"
          name="defaultReminderOffsetMinutes"
          defaultValue={values.defaultReminderOffsetMinutes}
          className={inputClass}
          aria-describedby="default-reminder-hint"
        >
          <option value="">No default reminder</option>
          {REMINDER_PRESETS.map((preset) => (
            <option key={preset.minutes} value={preset.minutes}>
              {preset.label}
            </option>
          ))}
        </select>
        <p id="default-reminder-hint" className="text-xs text-muted">
          Pre-filled when you add a task. You can change it on each task.
        </p>
        {state.fieldErrors?.defaultReminderOffsetMinutes ? (
          <p className="text-sm text-danger">{state.fieldErrors.defaultReminderOffsetMinutes}</p>
        ) : null}
      </div>

      <label className="flex min-h-11 items-center gap-3 text-sm font-medium">
        <input
          type="checkbox"
          name="emailRemindersEnabled"
          defaultChecked={values.emailRemindersEnabled === "on"}
          className="size-5 accent-primary"
        />
        Send reminders by email
      </label>

      <div>
        <SubmitButton pendingLabel="Saving…">Save changes</SubmitButton>
      </div>
    </form>
  );
}
