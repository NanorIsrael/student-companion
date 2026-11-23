import { randomUUID } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import { db } from "@/db";
import { users } from "@/db/schema";
import { softDeleteAccount } from "@/server/account/account-service";
import { auth } from "@/server/auth/auth";
import { authErrorCode } from "@/server/auth/errors";

/**
 * Exercises Better Auth against the real database (it uses its own connection,
 * so these rows are committed and cleaned up afterwards).
 */

const createdUserIds: string[] = [];

afterAll(async () => {
  if (createdUserIds.length) await db.delete(users).where(inArray(users.id, createdUserIds));
  await db.$client.end();
});

const PASSWORD = "correct-horse-battery";

async function signUp(email: string) {
  const result = await auth.api.signUpEmail({
    body: { name: "Ama Mensah", email, password: PASSWORD, timezone: "Africa/Accra" },
  });
  createdUserIds.push(result.user.id);
  return result.user;
}

async function signInError(email: string, password = PASSWORD) {
  try {
    await auth.api.signInEmail({ body: { email, password } });
  } catch (error) {
    return authErrorCode(error);
  }
  return undefined;
}

describe("Better Auth integration", () => {
  it("stores the email lowercase and the time zone from registration", async () => {
    const id = randomUUID();
    const user = await signUp(`Ama.${id}@Example.com`);

    const [row] = await db.select().from(users).where(eq(users.id, user.id));
    expect(row.email).toBe(`ama.${id}@example.com`);
    expect(row.timezone).toBe("Africa/Accra");
  });

  it("signs in with the correct password and rejects a wrong one", async () => {
    const email = `ama.${randomUUID()}@example.com`;
    await signUp(email);

    await expect(
      auth.api.signInEmail({ body: { email, password: PASSWORD } }),
    ).resolves.toMatchObject({
      user: { email },
    });
    expect(await signInError(email, "wrong-password")).toBe("INVALID_EMAIL_OR_PASSWORD");
  });

  it("rejects a second account with the same email", async () => {
    const email = `ama.${randomUUID()}@example.com`;
    await signUp(email);

    let code: string | undefined;
    try {
      await auth.api.signUpEmail({ body: { name: "Copy", email, password: PASSWORD } });
    } catch (error) {
      code = authErrorCode(error);
    }
    expect(code).toMatch(/^USER_ALREADY_EXISTS/);
  });

  it("blocks sign-in after soft delete and lets the email register again", async () => {
    const email = `ama.${randomUUID()}@example.com`;
    const user = await signUp(email);

    await softDeleteAccount(db, user.id);

    // Neither the original email nor the placeholder can sign in.
    expect(await signInError(email)).toBe("INVALID_EMAIL_OR_PASSWORD");
    expect(await signInError(`deleted+${user.id}@deleted.invalid`)).toBeDefined();

    const newAccount = await signUp(email);
    expect(newAccount.id).not.toBe(user.id);
  });
});
