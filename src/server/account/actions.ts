"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/db";
import {
  changePasswordSchema,
  deleteAccountSchema,
  profileSchema,
  toFieldErrors,
} from "@/lib/validation/account";
import { auth } from "@/server/auth/auth";
import { authErrorCode, isNextControlFlowError } from "@/server/auth/errors";
import { formValues, type FormState } from "@/lib/form-state";
import { requireUser } from "@/server/auth/session";
import { softDeleteAccount, updateProfile } from "./account-service";

const GENERIC_ERROR = "Something went wrong. Please try again.";

export async function updateProfileAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireUser();
  const raw = formValues(formData, [
    "name",
    "timezone",
    "defaultReminderOffsetMinutes",
    "emailRemindersEnabled",
  ]);
  const parsed = profileSchema.safeParse(raw);
  if (!parsed.success) {
    return { status: "error", fieldErrors: toFieldErrors(parsed.error), values: raw };
  }

  try {
    await updateProfile(db, user.id, parsed.data);
  } catch (error) {
    console.error("Profile update failed", error);
    return { status: "error", message: GENERIC_ERROR, values: raw };
  }

  return { status: "success", message: "Profile saved.", values: raw };
}

export async function changePasswordAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireUser();
  const raw = formValues(formData, ["currentPassword", "newPassword", "confirmPassword"]);
  const parsed = changePasswordSchema.safeParse(raw);
  if (!parsed.success) {
    return { status: "error", fieldErrors: toFieldErrors(parsed.error) };
  }

  try {
    await auth.api.changePassword({
      body: {
        currentPassword: parsed.data.currentPassword,
        newPassword: parsed.data.newPassword,
        revokeOtherSessions: true,
      },
      headers: await headers(),
    });
  } catch (error) {
    if (isNextControlFlowError(error)) throw error;
    if (authErrorCode(error) === "INVALID_PASSWORD") {
      return {
        status: "error",
        fieldErrors: { currentPassword: "Your current password is incorrect." },
      };
    }
    console.error("Password change failed", error);
    return { status: "error", message: GENERIC_ERROR };
  }

  // Revoking other sessions issues a new session cookie. Re-rendering in this
  // request would still see the old (now revoked) cookie, so redirect instead:
  // the next request carries the new cookie. The page shows the confirmation.
  redirect("/profile?passwordChanged=1");
}

export async function deleteAccountAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireUser();
  const raw = formValues(formData, ["password"]);
  const parsed = deleteAccountSchema.safeParse(raw);
  if (!parsed.success) {
    return { status: "error", fieldErrors: toFieldErrors(parsed.error) };
  }

  const requestHeaders = await headers();
  try {
    await auth.api.verifyPassword({
      body: { password: parsed.data.password },
      headers: requestHeaders,
    });
  } catch (error) {
    if (isNextControlFlowError(error)) throw error;
    if (authErrorCode(error) === "INVALID_PASSWORD") {
      return { status: "error", fieldErrors: { password: "Incorrect password." } };
    }
    console.error("Password verification failed", error);
    return { status: "error", message: GENERIC_ERROR };
  }

  try {
    // Sign out first so the browser's session cookie is cleared.
    await auth.api.signOut({ headers: requestHeaders });
    await softDeleteAccount(db, user.id);
  } catch (error) {
    if (isNextControlFlowError(error)) throw error;
    console.error("Account deletion failed", error);
    return { status: "error", message: GENERIC_ERROR };
  }

  redirect("/login?deleted=1");
}
