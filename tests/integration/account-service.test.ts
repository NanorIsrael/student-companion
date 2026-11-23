import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { accounts, reminders, sessions, users } from "@/db/schema";
import {
  deletedEmailPlaceholder,
  getProfile,
  softDeleteAccount,
  updateProfile,
} from "@/server/account/account-service";
import { createTask, createUser, withRollback, type TestDb } from "./db";

async function addCredentialAccount(db: TestDb, userId: string) {
  await db.insert(accounts).values({
    userId,
    accountId: userId,
    providerId: "credential",
    password: "hashed-password",
  });
}

async function addSession(db: TestDb, userId: string) {
  await db.insert(sessions).values({
    userId,
    token: `token-${userId}-${Math.random()}`,
    expiresAt: new Date(Date.now() + 86_400_000),
  });
}

describe("account service", () => {
  it("updates profile preferences", () =>
    withRollback(async ({ db }) => {
      const user = await createUser(db);

      await updateProfile(db, user.id, {
        name: "Ama K. Mensah",
        timezone: "Africa/Accra",
        defaultReminderOffsetMinutes: 1440,
        emailRemindersEnabled: false,
      });

      expect(await getProfile(db, user.id)).toMatchObject({
        name: "Ama K. Mensah",
        timezone: "Africa/Accra",
        defaultReminderOffsetMinutes: 1440,
        emailRemindersEnabled: false,
      });
    }));

  describe("softDeleteAccount", () => {
    it("frees the email, ends sessions, removes the password and cancels reminders", () =>
      withRollback(async ({ db }) => {
        const user = await createUser(db, { email: "ama@example.com" });
        await addCredentialAccount(db, user.id);
        await addSession(db, user.id);
        const task = await createTask(db, user.id, { dueAt: new Date("2030-01-10T12:00:00Z") });
        const [pending] = await db
          .insert(reminders)
          .values({ userId: user.id, taskId: task.id, remindAt: new Date("2030-01-09T12:00:00Z") })
          .returning();
        const [sent] = await db
          .insert(reminders)
          .values({
            userId: user.id,
            taskId: task.id,
            remindAt: new Date("2030-01-08T12:00:00Z"),
            status: "sent",
            sentAt: new Date(),
          })
          .returning();

        await softDeleteAccount(db, user.id);

        const [deleted] = await db.select().from(users).where(eq(users.id, user.id));
        expect(deleted.deletedAt).toBeInstanceOf(Date);
        expect(deleted.deletedEmail).toBe("ama@example.com");
        expect(deleted.email).toBe(deletedEmailPlaceholder(user.id));

        expect(await db.select().from(sessions).where(eq(sessions.userId, user.id))).toHaveLength(
          0,
        );
        const [account] = await db.select().from(accounts).where(eq(accounts.userId, user.id));
        expect(account.password).toBeNull();

        const statuses = Object.fromEntries(
          (await db.select().from(reminders).where(eq(reminders.userId, user.id))).map((r) => [
            r.id,
            r.status,
          ]),
        );
        expect(statuses).toEqual({ [pending.id]: "cancelled", [sent.id]: "sent" });

        // Deleted users are excluded from profile reads.
        expect(await getProfile(db, user.id)).toBeNull();

        // The email can be registered again.
        await expect(createUser(db, { email: "ama@example.com" })).resolves.toBeDefined();
      }));

    it("is idempotent", () =>
      withRollback(async ({ db }) => {
        const user = await createUser(db, { email: "kofi@example.com" });
        await softDeleteAccount(db, user.id);
        await softDeleteAccount(db, user.id);

        const [deleted] = await db.select().from(users).where(eq(users.id, user.id));
        expect(deleted.deletedEmail).toBe("kofi@example.com");
      }));
  });
});
