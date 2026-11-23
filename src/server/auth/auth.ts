import "server-only";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { betterAuth } from "better-auth/minimal";
import { nextCookies } from "better-auth/next-js";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { accounts, sessions, users, verifications } from "@/db/schema";
import { env } from "@/lib/env";
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from "@/lib/validation/account";
import { sendEmail } from "@/server/email/send-email";
import { passwordResetEmail } from "@/server/email/templates";

const ONE_HOUR = 60 * 60;
const ONE_DAY = 24 * ONE_HOUR;

/**
 * Better Auth server instance (email + password, database sessions).
 * See tech-stack.md §3.1 and PROJECT_SCOPE.md Feature 1.
 */
export const auth = betterAuth({
  baseURL: env.APP_BASE_URL,
  secret: env.BETTER_AUTH_SECRET,

  database: drizzleAdapter(db, {
    provider: "pg",
    schema: { user: users, session: sessions, account: accounts, verification: verifications },
  }),

  advanced: {
    database: { generateId: "uuid" },
  },

  // Password reset tokens are stored hashed (Section 6.1).
  verification: { storeIdentifier: "hashed" },

  emailAndPassword: {
    enabled: true,
    autoSignIn: true, // registration logs the student in (no email verification in Phase 1)
    minPasswordLength: PASSWORD_MIN_LENGTH,
    maxPasswordLength: PASSWORD_MAX_LENGTH,
    resetPasswordTokenExpiresIn: ONE_HOUR,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }) => {
      // Not awaited, so response time doesn't reveal whether the account exists.
      void sendEmail(passwordResetEmail({ to: user.email, name: user.name, resetUrl: url })).catch(
        (error: unknown) => console.error("Failed to send password reset email", error),
      );
    },
  },

  user: {
    additionalFields: {
      timezone: { type: "string", required: false, defaultValue: "UTC", input: true },
    },
  },

  session: {
    expiresIn: 30 * ONE_DAY,
    updateAge: ONE_DAY,
  },

  databaseHooks: {
    session: {
      create: {
        // Soft-deleted accounts can never start a session.
        before: async (session) => {
          const [user] = await db
            .select({ deletedAt: users.deletedAt })
            .from(users)
            .where(eq(users.id, session.userId));
          if (!user || user.deletedAt) return false;
        },
      },
    },
  },

  plugins: [nextCookies()], // must stay last
});
