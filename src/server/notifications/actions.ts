"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { requireUser } from "@/server/auth/session";
import { markAllRead, markRead } from "./notification-service";

/** Marks a notification read and opens its task (or stays on the list if the task is gone). */
export async function openNotificationAction(notificationId: string): Promise<void> {
  const user = await requireUser();
  const { relatedTaskId } = await markRead(db, user.id, notificationId);
  if (relatedTaskId) redirect(`/tasks/${relatedTaskId}`);
  refresh();
}

export async function markAllReadAction(): Promise<void> {
  const user = await requireUser();
  await markAllRead(db, user.id);
  refresh();
}
