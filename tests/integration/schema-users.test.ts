import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { users } from "@/db/schema";
import { createUser, expectDbError, withRollback } from "./db";

describe("users table", () => {
  it("applies profile defaults", () =>
    withRollback(async ({ db }) => {
      const user = await createUser(db);
      expect(user.timezone).toBe("UTC");
      expect(user.defaultReminderOffsetMinutes).toBeNull();
      expect(user.emailRemindersEnabled).toBe(true);
      expect(user.emailVerified).toBe(false);
      expect(user.deletedAt).toBeNull();
    }));

  it("rejects duplicate emails", () =>
    withRollback(async ({ db, client }) => {
      await createUser(db, { email: "ama@example.com" });
      const error = await expectDbError(client, () => createUser(db, { email: "ama@example.com" }));
      expect(error.constraint).toBe("users_email_unique");
    }));

  it("requires emails to be stored lowercase", () =>
    withRollback(async ({ db, client }) => {
      const error = await expectDbError(client, () => createUser(db, { email: "Ama@Example.com" }));
      expect(error.constraint).toBe("users_email_lowercase");
    }));

  it("rejects a blank full name", () =>
    withRollback(async ({ db, client }) => {
      const error = await expectDbError(client, () => createUser(db, { name: "   " }));
      expect(error.constraint).toBe("users_full_name_not_blank");
    }));

  it("limits the default reminder offset to 0–7 days", () =>
    withRollback(async ({ db, client }) => {
      await createUser(db, { defaultReminderOffsetMinutes: 1440 });
      const error = await expectDbError(client, () =>
        createUser(db, { defaultReminderOffsetMinutes: 10081 }),
      );
      expect(error.constraint).toBe("users_default_reminder_offset_range");
    }));

  describe("soft delete", () => {
    it("frees the email address for a new registration", () =>
      withRollback(async ({ db }) => {
        const original = await createUser(db, { email: "ama@example.com" });

        await db
          .update(users)
          .set({
            deletedAt: new Date(),
            deletedEmail: original.email,
            email: `deleted+${original.id}@deleted.invalid`,
          })
          .where(eq(users.id, original.id));

        const newAccount = await createUser(db, { email: "ama@example.com" });
        expect(newAccount.id).not.toBe(original.id);
      }));

    it("requires deleted_at and deleted_email to be set together", () =>
      withRollback(async ({ db, client }) => {
        const user = await createUser(db);
        const error = await expectDbError(client, () =>
          db.update(users).set({ deletedAt: new Date() }).where(eq(users.id, user.id)),
        );
        expect(error.constraint).toBe("users_soft_delete_consistent");
      }));
  });
});
