import { and, eq, inArray, isNull } from "drizzle-orm";
import { accounts, reminders, sessions, users } from "@/db/schema";
import type { DbExecutor } from "@/db/types";

/**
 * Account business logic. Functions take a DbExecutor so they can run inside
 * a caller's transaction (and be tested inside a rolled-back one).
 */

export type Profile = {
  id: string;
  name: string;
  email: string;
  timezone: string;
  defaultReminderOffsetMinutes: number | null;
  emailRemindersEnabled: boolean;
};

export type ProfileUpdate = Omit<Profile, "id" | "email">;

export async function getProfile(db: DbExecutor, userId: string): Promise<Profile | null> {
  const [profile] = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      timezone: users.timezone,
      defaultReminderOffsetMinutes: users.defaultReminderOffsetMinutes,
      emailRemindersEnabled: users.emailRemindersEnabled,
    })
    .from(users)
    .where(and(eq(users.id, userId), isNull(users.deletedAt)));
  return profile ?? null;
}

export async function updateProfile(
  db: DbExecutor,
  userId: string,
  update: ProfileUpdate,
): Promise<void> {
  await db
    .update(users)
    .set(update)
    .where(and(eq(users.id, userId), isNull(users.deletedAt)));
}

/** Placeholder written into `users.email` when an account is soft-deleted (scope D16). */
export function deletedEmailPlaceholder(userId: string): string {
  return `deleted+${userId}@deleted.invalid`;
}

/**
 * Soft-deletes an account (PROJECT_SCOPE.md Feature 1):
 * - sets deleted_at and moves the email to deleted_email, freeing the address;
 * - ends every session and removes the password hash, so the account can't sign in;
 * - cancels pending reminders, so no more emails are sent.
 * Academic data is kept but excluded from all queries.
 */
export async function softDeleteAccount(db: DbExecutor, userId: string): Promise<void> {
  await db.transaction(async (tx) => {
    const [user] = await tx
      .select({ email: users.email })
      .from(users)
      .where(and(eq(users.id, userId), isNull(users.deletedAt)))
      .for("update");
    if (!user) return; // already deleted

    await tx
      .update(users)
      .set({
        deletedAt: new Date(),
        deletedEmail: user.email,
        email: deletedEmailPlaceholder(userId),
      })
      .where(eq(users.id, userId));

    await tx.delete(sessions).where(eq(sessions.userId, userId));
    await tx.update(accounts).set({ password: null }).where(eq(accounts.userId, userId));
    await tx
      .update(reminders)
      .set({ status: "cancelled" })
      .where(
        and(eq(reminders.userId, userId), inArray(reminders.status, ["pending", "processing"])),
      );
  });
}
