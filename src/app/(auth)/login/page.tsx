import type { Metadata } from "next";
import { Suspense } from "react";
import { RedirectIfSignedIn } from "../redirect-if-signed-in";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Log in" };

export default function LoginPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Log in</h1>
      <p className="mt-1 mb-6 text-sm text-muted">Welcome back. Let&apos;s see what&apos;s due.</p>
      <Suspense>
        <RedirectIfSignedIn />
      </Suspense>
      {/* The form reads ?next, ?reset and ?deleted, which are request data. */}
      <Suspense fallback={<div className="h-64" aria-hidden />}>
        <LoginForm />
      </Suspense>
    </>
  );
}
