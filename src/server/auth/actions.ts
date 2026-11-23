"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { env } from "@/lib/env";
import { safeRedirectPath } from "@/lib/safe-redirect";
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  toFieldErrors,
} from "@/lib/validation/account";
import { auth } from "./auth";
import { authErrorCode, isNextControlFlowError } from "./errors";
import { formValues, type FormState } from "@/lib/form-state";

const GENERIC_ERROR = "Something went wrong. Please try again.";

export async function registerAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const raw = formValues(formData, ["name", "email", "password", "timezone"]);
  const values = { name: raw.name, email: raw.email };
  const parsed = registerSchema.safeParse(raw);
  if (!parsed.success) {
    return { status: "error", fieldErrors: toFieldErrors(parsed.error), values };
  }

  try {
    await auth.api.signUpEmail({ body: parsed.data, headers: await headers() });
  } catch (error) {
    if (isNextControlFlowError(error)) throw error;
    if (authErrorCode(error)?.startsWith("USER_ALREADY_EXISTS")) {
      return {
        status: "error",
        fieldErrors: { email: "An account with this email already exists. Try logging in." },
        values,
      };
    }
    console.error("Registration failed", error);
    return { status: "error", message: GENERIC_ERROR, values };
  }

  // New accounts go through the skippable setup (scope §5.1).
  redirect("/welcome");
}

export async function loginAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const raw = formValues(formData, ["email", "password", "next"]);
  const values = { email: raw.email };
  const parsed = loginSchema.safeParse(raw);
  if (!parsed.success) {
    return { status: "error", fieldErrors: toFieldErrors(parsed.error), values };
  }

  try {
    await auth.api.signInEmail({ body: parsed.data, headers: await headers() });
  } catch (error) {
    if (isNextControlFlowError(error)) throw error;
    const code = authErrorCode(error);
    if (code === "INVALID_EMAIL_OR_PASSWORD" || code === "FAILED_TO_CREATE_SESSION") {
      return { status: "error", message: "Incorrect email or password.", values };
    }
    console.error("Login failed", error);
    return { status: "error", message: GENERIC_ERROR, values };
  }

  redirect(safeRedirectPath(raw.next));
}

export async function logoutAction(): Promise<void> {
  try {
    await auth.api.signOut({ headers: await headers() });
  } catch (error) {
    // Already signed out (e.g. expired session): continue to the login page.
    if (isNextControlFlowError(error)) throw error;
  }
  redirect("/login");
}

export async function forgotPasswordAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const raw = formValues(formData, ["email"]);
  const parsed = forgotPasswordSchema.safeParse(raw);
  if (!parsed.success) {
    return { status: "error", fieldErrors: toFieldErrors(parsed.error), values: raw };
  }

  try {
    await auth.api.requestPasswordReset({
      body: { email: parsed.data.email, redirectTo: `${env.APP_BASE_URL}/reset-password` },
      headers: await headers(),
    });
  } catch (error) {
    console.error("Password reset request failed", error);
    return { status: "error", message: GENERIC_ERROR, values: raw };
  }

  // Same response whether or not the account exists (Section 6.1).
  return {
    status: "success",
    message: "If an account exists for that email, we've sent a link to reset your password.",
  };
}

export async function resetPasswordAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const raw = formValues(formData, ["token", "password", "confirmPassword"]);
  const parsed = resetPasswordSchema.safeParse(raw);
  if (!parsed.success) {
    return { status: "error", fieldErrors: toFieldErrors(parsed.error) };
  }

  try {
    await auth.api.resetPassword({
      body: { token: parsed.data.token, newPassword: parsed.data.password },
      headers: await headers(),
    });
  } catch (error) {
    if (isNextControlFlowError(error)) throw error;
    if (authErrorCode(error) === "INVALID_TOKEN") {
      return {
        status: "error",
        message: "This reset link is invalid or has expired. Request a new one.",
      };
    }
    console.error("Password reset failed", error);
    return { status: "error", message: GENERIC_ERROR };
  }

  redirect("/login?reset=1");
}
