import "server-only";
import { and, eq, isNull } from "drizzle-orm";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db } from "@/db";
import { users } from "@/db/schema";
import { auth } from "./auth";

/**
 * Data Access Layer for the signed-in user. Every page, server action and
 * service that touches student data starts from `requireUser()`.
 * Reads request headers, so callers must render inside <Suspense>.
 */

export type CurrentUser = {
  id: string;
  name: string;
  email: string;
  timezone: string;
};

/** The signed-in, non-deleted user, or null. Cached for the duration of one request. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return null;

  const [user] = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      timezone: users.timezone,
      lastActiveAt: users.lastActiveAt,
    })
    .from(users)
    .where(and(eq(users.id, session.user.id), isNull(users.deletedAt)));

  if (!user) return null;

  await recordActivity(user.id, user.lastActiveAt);

  return { id: user.id, name: user.name, email: user.email, timezone: user.timezone };
});

/** The signed-in user; redirects to the login page otherwise. */
export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

const ACTIVITY_INTERVAL_MS = 60 * 60 * 1000;

/** Updates last_active_at at most once an hour (usage metrics, Section 11). */
async function recordActivity(userId: string, lastActiveAt: Date | null) {
  if (lastActiveAt && Date.now() - lastActiveAt.getTime() < ACTIVITY_INTERVAL_MS) return;
  try {
    await db.update(users).set({ lastActiveAt: new Date() }).where(eq(users.id, userId));
  } catch (error) {
    console.error("Failed to record user activity", error);
  }
}
