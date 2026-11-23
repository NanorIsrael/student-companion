import Link from "next/link";
import type { ReactNode } from "react";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { AddTaskButton } from "@/components/navigation/add-task-button";
import { BottomNav, SideNav } from "@/components/navigation/app-nav";
import { NotificationBell } from "@/components/navigation/notification-bell";

/**
 * Shell for signed-in pages: top bar + bottom tabs on phones, sidebar on
 * tablets/desktops. The shell itself is static; each page checks the session
 * inside <Suspense> (see ./signed-in.tsx), and src/proxy.ts redirects
 * signed-out visitors early.
 */
export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-full flex-1 flex-col md:flex-row">
      <a
        href="#main"
        className="sr-only z-30 rounded bg-primary px-3 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Skip to content
      </a>

      <aside className="hidden w-60 shrink-0 flex-col gap-6 border-r border-line bg-surface p-4 md:flex">
        <Link href="/dashboard" className="px-3 text-lg font-semibold">
          Student Companion
        </Link>
        <SideNav />
        <div className="mt-auto flex flex-col gap-1 border-t border-line pt-4">
          <NotificationBell variant="sidebar" />
          <Link
            href="/profile"
            className="flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-muted hover:bg-line/60 hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
          >
            Profile
          </Link>
          <SignOutButton />
        </div>
      </aside>

      <div className="flex flex-1 flex-col">
        <header className="sticky top-0 z-10 flex h-14 items-center justify-between border-b border-line bg-surface px-4 md:hidden">
          <Link href="/dashboard" className="text-base font-semibold">
            Student Companion
          </Link>
          <div className="-mr-2 flex items-center">
            <NotificationBell variant="icon" />
            <Link
              href="/profile"
              aria-label="Profile"
              className="flex size-11 items-center justify-center rounded-full text-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
            >
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                aria-hidden
              >
                <circle cx="12" cy="8" r="4" />
                <path d="M4 21a8 8 0 0 1 16 0" strokeLinecap="round" />
              </svg>
            </Link>
          </div>
        </header>

        {/* Bottom padding keeps content clear of the fixed tab bar on phones. */}
        <main id="main" className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 pb-24 md:px-8 md:pb-8">
          {children}
        </main>
      </div>

      <AddTaskButton />
      <BottomNav />
    </div>
  );
}
