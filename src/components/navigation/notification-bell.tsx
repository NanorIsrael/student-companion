import Link from "next/link";
import { Suspense } from "react";
import { db } from "@/db";
import { getCurrentUser } from "@/server/auth/session";
import { countUnread } from "@/server/notifications/notification-service";

/**
 * Link to the notification list with the unread count (scope Feature 5).
 * The count reads the session, so it streams inside <Suspense>; the static
 * shell shows the plain bell meanwhile.
 */
export function NotificationBell({ variant }: { variant: "icon" | "sidebar" }) {
  return (
    <Suspense fallback={<BellLink variant={variant} unread={0} />}>
      <BellWithCount variant={variant} />
    </Suspense>
  );
}

async function BellWithCount({ variant }: { variant: "icon" | "sidebar" }) {
  const user = await getCurrentUser();
  const unread = user ? await countUnread(db, user.id) : 0;
  return <BellLink variant={variant} unread={unread} />;
}

function BellLink({ variant, unread }: { variant: "icon" | "sidebar"; unread: number }) {
  const label = unread > 0 ? `Notifications, ${unread} unread` : "Notifications";
  const badge =
    unread > 0 ? (
      <span
        aria-hidden
        className="absolute top-1.5 right-1 min-w-5 rounded-full bg-danger px-1 text-center text-[11px] leading-5 font-semibold text-white tabular-nums"
      >
        {unread > 99 ? "99+" : unread}
      </span>
    ) : null;
  const bell = (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
      <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
    </svg>
  );

  if (variant === "icon") {
    return (
      <Link
        href="/notifications"
        aria-label={label}
        className="relative flex size-11 items-center justify-center rounded-full text-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
      >
        {bell}
        {badge}
      </Link>
    );
  }
  return (
    <Link
      href="/notifications"
      aria-label={label}
      className="relative flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium text-muted hover:bg-line/60 hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
    >
      {bell}
      Notifications
      {unread > 0 ? (
        <span
          aria-hidden
          className="ml-auto min-w-5 rounded-full bg-danger px-1.5 text-center text-xs leading-5 font-semibold text-white tabular-nums"
        >
          {unread > 99 ? "99+" : unread}
        </span>
      ) : null}
    </Link>
  );
}
