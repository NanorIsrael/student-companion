"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useActionState } from "react";
import { FormField } from "@/components/forms/form-field";
import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { initialFormState } from "@/lib/form-state";
import { loginAction } from "@/server/auth/actions";

export function LoginForm() {
  const searchParams = useSearchParams();
  const [state, formAction] = useActionState(loginAction, initialFormState);

  const notice = searchParams.get("reset")
    ? "Your password has been reset. Log in with your new password."
    : searchParams.get("deleted")
      ? "Your account has been deleted."
      : undefined;

  return (
    <form action={formAction} className="flex flex-col gap-4">
      {state.status === "idle" ? <FormMessage status="success" message={notice} /> : null}
      <FormMessage status={state.status} message={state.message} />

      <input type="hidden" name="next" value={searchParams.get("next") ?? ""} />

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
        autoComplete="current-password"
        required
        error={state.fieldErrors?.password}
      />

      <div className="-mt-1 text-right text-sm">
        <Link href="/forgot-password" className="font-medium text-primary hover:underline">
          Forgot password?
        </Link>
      </div>

      <SubmitButton pendingLabel="Logging in…" fullWidth>
        Log in
      </SubmitButton>

      <p className="text-center text-sm text-muted">
        New here?{" "}
        <Link href="/register" className="font-medium text-primary hover:underline">
          Create an account
        </Link>
      </p>
    </form>
  );
}
