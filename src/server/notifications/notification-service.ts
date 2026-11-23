import { and, count, desc, eq } from "drizzle-orm";
import { notifications } from "@/db/schema";
import type { DbExecutor } from "@/db/types";

/** In-app notification history (PROJECT_SCOPE.md Feature 5). Always scoped to the user. */

export const NOTIFICATIONS_PAGE_SIZE = 20;

export type NotificationItem = {
  id: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: Date;
  /** null once the task has been deleted. */
  relatedTaskId: string | null;
};

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Newest first, `page` starting at 1. */
export async function listNotifications(
  db: DbExecutor,
  userId: string,
  page: number,
  pageSize = NOTIFICATIONS_PAGE_SIZE,
): Promise<{ items: NotificationItem[]; total: number; pages: number }> {
  const [items, [{ total }]] = await Promise.all([
    db
      .select({
        id: notifications.id,
        title: notifications.title,
        message: notifications.message,
        isRead: notifications.isRead,
        createdAt: notifications.createdAt,
        relatedTaskId: notifications.relatedTaskId,
      })
      .from(notifications)
      .where(eq(notifications.userId, userId))
      .orderBy(desc(notifications.createdAt), desc(notifications.id))
      .limit(pageSize)
      .offset((Math.max(page, 1) - 1) * pageSize),
    db.select({ total: count() }).from(notifications).where(eq(notifications.userId, userId)),
  ]);
  return { items, total, pages: Math.max(1, Math.ceil(total / pageSize)) };
}

export async function countUnread(db: DbExecutor, userId: string): Promise<number> {
  const [{ unread }] = await db
    .select({ unread: count() })
    .from(notifications)
    .where(and(eq(notifications.userId, userId), eq(notifications.isRead, false)));
  return unread;
}

/** Marks one notification read; returns its task id (if any) so the caller can open it. */
export async function markRead(
  db: DbExecutor,
  userId: string,
  notificationId: string,
): Promise<{ found: boolean; relatedTaskId: string | null }> {
  if (!UUID_PATTERN.test(notificationId)) return { found: false, relatedTaskId: null };
  const [row] = await db
    .update(notifications)
    .set({ isRead: true })
    .where(and(eq(notifications.id, notificationId), eq(notifications.userId, userId)))
    .returning({ relatedTaskId: notifications.relatedTaskId });
  return row
    ? { found: true, relatedTaskId: row.relatedTaskId }
    : { found: false, relatedTaskId: null };
}

export async function markAllRead(db: DbExecutor, userId: string): Promise<number> {
  const updated = await db
    .update(notifications)
    .set({ isRead: true })
    .where(and(eq(notifications.userId, userId), eq(notifications.isRead, false)))
    .returning({ id: notifications.id });
  return updated.length;
}
