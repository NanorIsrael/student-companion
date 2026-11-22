import type { ReactNode } from "react";
import Link from "next/link";
import { BottomNav, SideNav } from "@/components/navigation/app-nav";

/**
 * Shell for signed-in pages: top bar + bottom tabs on phones,
 * sidebar on tablets/desktops. Auth protection is added in the auth step.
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
      </aside>

      <div className="flex flex-1 flex-col">
        <header className="sticky top-0 z-10 flex h-14 items-center border-b border-line bg-surface px-4 md:hidden">
          <Link href="/dashboard" className="text-base font-semibold">
            Student Companion
          </Link>
        </header>

        {/* Bottom padding keeps content clear of the fixed tab bar on phones. */}
        <main id="main" className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 pb-24 md:px-8 md:pb-8">
          {children}
        </main>
      </div>

      <BottomNav />
    </div>
  );
}
