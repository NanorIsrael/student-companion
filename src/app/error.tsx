"use client";

import Link from "next/link";
import { useEffect } from "react";

/**
 * Friendly fallback for unexpected errors (scope 6.1/6.6): no internal
 * details are shown, only a reference the logs can be matched with.
 */
export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  const reference = error instanceof Error && "digest" in error ? String(error.digest) : null;

  return (
    <main
      id="main"
      className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-4 px-4 py-12"
    >
      <h1 className="text-2xl font-semibold tracking-tight">Something went wrong</h1>
      <p className="text-muted">
        We couldn&apos;t load this page. Your data is safe — please try again in a moment.
      </p>
      {reference ? <p className="text-xs text-muted">Reference: {reference}</p> : null}
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => retry()}
          className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90 focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:outline-none"
        >
          Try again
        </button>
        <Link
          href="/dashboard"
          className="inline-flex min-h-11 items-center justify-center rounded-lg border border-line bg-surface px-4 text-sm font-semibold hover:bg-line/50"
        >
          Go to dashboard
        </Link>
      </div>
    </main>
  );
}
