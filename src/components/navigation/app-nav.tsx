"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { primaryNavItems } from "./nav-items";

/*
 * With Cache Components, usePathname() suspends while prerendering pages whose
 * dynamic params are only known at request time (e.g. /timetable/[id]/edit).
 * Each nav is therefore wrapped in <Suspense>: the prerendered fallback is the
 * same nav without the active highlight, which appears once the path is known.
 */

type Pathname = string | null;

function isActive(pathname: Pathname, href: string) {
  return pathname !== null && (pathname === href || pathname.startsWith(`${href}/`));
}

/** Bottom tab bar on phones (primary navigation, mobile-first). */
export function BottomNav() {
  return (
    <Suspense fallback={<BottomNavView pathname={null} />}>
      <BottomNavWithPath />
    </Suspense>
  );
}

/** Sidebar on tablets and desktops. */
export function SideNav() {
  return (
    <Suspense fallback={<SideNavView pathname={null} />}>
      <SideNavWithPath />
    </Suspense>
  );
}

function BottomNavWithPath() {
  return <BottomNavView pathname={usePathname()} />;
}

function SideNavWithPath() {
  return <SideNavView pathname={usePathname()} />;
}

function BottomNavView({ pathname }: { pathname: Pathname }) {
  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <ul className="grid grid-cols-4">
        {primaryNavItems.map((item) => {
          const active = isActive(pathname, item.href);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-medium focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none focus-visible:ring-inset ${
                  active ? "text-primary" : "text-muted"
                }`}
              >
                {item.icon}
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function SideNavView({ pathname }: { pathname: Pathname }) {
  return (
    <nav aria-label="Primary" className="hidden md:block">
      <ul className="flex flex-col gap-1">
        {primaryNavItems.map((item) => {
          const active = isActive(pathname, item.href);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none ${
                  active
                    ? "bg-primary/10 text-primary"
                    : "text-muted hover:bg-line/60 hover:text-foreground"
                }`}
              >
                {item.icon}
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
