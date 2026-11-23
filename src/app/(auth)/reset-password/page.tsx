import type { Metadata } from "next";
import { Suspense } from "react";
import { ResetPasswordForm } from "./reset-password-form";

export const metadata: Metadata = { title: "Choose a new password" };

export default function ResetPasswordPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Choose a new password</h1>
      <p className="mt-1 mb-6 text-sm text-muted">You&apos;ll be signed out of other devices.</p>
      {/* Reads ?token and ?error from the URL. */}
      <Suspense fallback={<div className="h-48" aria-hidden />}>
        <ResetPasswordForm />
      </Suspense>
    </>
  );
}
