import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Not found" };

/**
 * Shown for unknown URLs and for records that don't exist or belong to
 * someone else (scope §4: "not found" either way, revealing nothing).
 */
export default function NotFound() {
  return (
    <main
      id="main"
      className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-4 px-4 py-12"
    >
      <h1 className="text-2xl font-semibold tracking-tight">Page not found</h1>
      <p className="text-muted">This page doesn&apos;t exist, or it may have been deleted.</p>
      <Link
        href="/dashboard"
        className="inline-flex min-h-11 items-center justify-center self-start rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90"
      >
        Go to dashboard
      </Link>
    </main>
  );
}
