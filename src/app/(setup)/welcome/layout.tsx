import type { ReactNode } from "react";
import { skipOnboardingAction } from "@/server/onboarding/actions";

/**
 * Focused layout for the 3-step setup after sign-up (scope §5.1): no app
 * navigation, and "Skip setup" always available.
 */
export default function WelcomeLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="sticky top-0 z-10 flex h-14 items-center justify-between border-b border-line bg-surface px-4">
        <span className="text-base font-semibold">Student Companion</span>
        <form action={skipOnboardingAction}>
          <button
            type="submit"
            className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold text-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
          >
            Skip setup
          </button>
        </form>
      </header>
      <main id="main" className="mx-auto w-full max-w-2xl flex-1 px-4 py-6 pb-12">
        {children}
      </main>
    </div>
  );
}
