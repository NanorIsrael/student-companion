"use client";

import Link from "next/link";
import { useActionState, useSyncExternalStore } from "react";
import { FormField } from "@/components/forms/form-field";
import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { initialFormState } from "@/lib/form-state";
import {
  NAME_MAX_LENGTH,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
} from "@/lib/validation/account";
import { registerAction } from "@/server/auth/actions";

const subscribe = () => () => {};
const browserTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
const serverTimeZone = () => "";

export function RegisterForm() {
  const [state, formAction] = useActionState(registerAction, initialFormState);
  // Detected in the browser; the server falls back to UTC if empty.
  const timezone = useSyncExternalStore(subscribe, browserTimeZone, serverTimeZone);

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <FormMessage status={state.status} message={state.message} />

      <input type="hidden" name="timezone" value={timezone} />

      <FormField
        label="Full name"
        name="name"
        autoComplete="name"
        required
        maxLength={NAME_MAX_LENGTH}
        defaultValue={state.values?.name}
        error={state.fieldErrors?.name}
      />
      <FormField
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        inputMode="email"
        required
        defaultValue={state.values?.email}
        error={state.fieldErrors?.email}
      />
      <FormField
        label="Password"
        name="password"
        type="password"
        autoComplete="new-password"
        required
        minLength={PASSWORD_MIN_LENGTH}
        maxLength={PASSWORD_MAX_LENGTH}
        hint={`At least ${PASSWORD_MIN_LENGTH} characters.`}
        error={state.fieldErrors?.password}
      />

      <SubmitButton pendingLabel="Creating account…" fullWidth>
        Create account
      </SubmitButton>

      <p className="text-center text-sm text-muted">
        Already have an account?{" "}
        <Link href="/login" className="font-medium text-primary hover:underline">
          Log in
        </Link>
      </p>
    </form>
  );
}
