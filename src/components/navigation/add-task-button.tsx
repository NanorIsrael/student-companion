"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";

/** Pages where the floating button shows (not on forms, where it would cover buttons). */
const SHOW_ON = ["/dashboard", "/tasks", "/timetable", "/calendar"];

/**
 * Persistent "Add task" button on phones (scope 5.6: quick capture). Sits
 * above the bottom tab bar. usePathname() needs <Suspense> under Cache
 * Components; the fallback renders nothing.
 */
export function AddTaskButton() {
  return (
    <Suspense fallback={null}>
      <AddTaskButtonForPath />
    </Suspense>
  );
}

function AddTaskButtonForPath() {
  const pathname = usePathname();
  if (!SHOW_ON.includes(pathname)) return null;

  return (
    <Link
      href="/tasks/new"
      aria-label="Add task"
      className="fixed right-4 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-20 flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg hover:opacity-90 focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:outline-none md:hidden"
    >
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden>
        <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    </Link>
  );
}
