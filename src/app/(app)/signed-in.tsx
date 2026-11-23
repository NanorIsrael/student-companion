import type { ReactNode } from "react";
import { requireUser } from "@/server/auth/session";

/**
 * Renders its children only for a signed-in user (redirects to /login otherwise).
 * Reads the session, so it must sit inside <Suspense>.
 */
export async function SignedIn({ children }: { children: ReactNode }) {
  await requireUser();
  return children;
}

/** Placeholder shown while the session is checked. */
export function PageSkeleton() {
  return (
    <div className="animate-pulse space-y-3" aria-busy="true" aria-label="Loading">
      <div className="h-24 rounded-xl bg-line/60" />
      <div className="h-24 rounded-xl bg-line/60" />
    </div>
  );
}
