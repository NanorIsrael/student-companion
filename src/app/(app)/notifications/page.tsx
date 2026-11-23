import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { db } from "@/db";
import { formatInstant } from "@/lib/dates";
import { requireUser } from "@/server/auth/session";
import { markAllReadAction, openNotificationAction } from "@/server/notifications/actions";
import { countUnread, listNotifications } from "@/server/notifications/notification-service";
import { PageSkeleton } from "../signed-in";

export const metadata: Metadata = { title: "Notifications" };

export default function NotificationsPage({ searchParams }: PageProps<"/notifications">) {
  return (
    <>
      <PageHeader title="Notifications" description="Your task reminders, newest first." />
      <Suspense fallback={<PageSkeleton />}>
        <NotificationsContent searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function NotificationsContent({
  searchParams,
}: {
  searchParams: PageProps<"/notifications">["searchParams"];
}) {
  const user = await requireUser();
  const params = await searchParams;
  const requested = Number(typeof params.page === "string" ? params.page : "1");
  const page = Number.isInteger(requested) && requested > 0 ? requested : 1;
  const [{ items, pages }, unread] = await Promise.all([
    listNotifications(db, user.id, page),
    countUnread(db, user.id),
  ]);

  if (items.length === 0 && page === 1) {
    return (
      <EmptyState
        title="No notifications yet"
        message="When a task reminder is due, it appears here and is emailed to you."
      />
    );
  }

  return (
    <div className="flex max-w-2xl flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted" role="status">
          {unread === 0 ? "All caught up." : `${unread} unread`}
        </p>
        {unread > 0 ? (
          <form action={markAllReadAction}>
            <button
              type="submit"
              className="inline-flex min-h-11 items-center rounded-lg border border-line bg-surface px-4 text-sm font-semibold hover:bg-line/50 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
            >
              Mark all as read
            </button>
          </form>
        ) : null}
      </div>

      <ul aria-label="Notifications" className="flex flex-col gap-2">
        {items.map((item) => (
          <li key={item.id}>
            {/* A form, so opening marks it read and works without JavaScript. */}
            <form action={openNotificationAction.bind(null, item.id)}>
              <button
                type="submit"
                className={`flex w-full items-start gap-3 rounded-xl border p-4 text-left hover:border-primary focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none ${
                  item.isRead ? "border-line bg-surface" : "border-primary/40 bg-primary/5"
                }`}
              >
                <span
                  aria-hidden
                  className={`mt-1.5 size-2.5 shrink-0 rounded-full ${item.isRead ? "bg-transparent" : "bg-primary"}`}
                />
                <span className="min-w-0 flex-1">
                  {item.isRead ? null : <span className="sr-only">Unread: </span>}
                  <span className="block font-semibold break-words">Reminder: {item.title}</span>
                  <span className="block text-sm break-words text-muted">{item.message}</span>
                  <span className="mt-1 block text-xs text-muted">
                    {formatInstant(item.createdAt, user.timezone)}
                    {item.relatedTaskId ? "" : " · task deleted"}
                  </span>
                </span>
              </button>
            </form>
          </li>
        ))}
      </ul>

      {pages > 1 ? (
        <nav aria-label="Pages" className="flex items-center justify-between gap-3">
          {page > 1 ? (
            <Link href={`/notifications?page=${page - 1}`} className={pageLink}>
              ← Newer
            </Link>
          ) : (
            <span />
          )}
          <span className="text-sm text-muted">
            Page {Math.min(page, pages)} of {pages}
          </span>
          {page < pages ? (
            <Link href={`/notifications?page=${page + 1}`} className={pageLink}>
              Older →
            </Link>
          ) : (
            <span />
          )}
        </nav>
      ) : null}
    </div>
  );
}

const pageLink =
  "inline-flex min-h-11 items-center rounded-lg border border-line bg-surface px-4 text-sm font-semibold hover:bg-line/50";
