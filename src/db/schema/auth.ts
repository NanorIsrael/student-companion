import { sql } from "drizzle-orm";
import { boolean, check, index, integer, pgTable, text, uuid } from "drizzle-orm/pg-core";
import { createdAt, id, instant, updatedAt } from "./columns";

/**
 * Authentication tables, shaped for Better Auth (user, session, account,
 * verification). Passwords live in `accounts.password` (hashed by Better Auth);
 * password-reset tokens live in `verifications` (stored hashed via
 * `verification.storeIdentifier: "hashed"`).
 */

export const users = pgTable(
  "users",
  {
    id: id(),
    // Better Auth's `name` field; the column follows the scope's naming.
    name: text("full_name").notNull(),
    email: text("email").notNull().unique(),
    emailVerified: boolean("email_verified").notNull().default(false),
    image: text("image"),

    // Profile & preferences (PROJECT_SCOPE.md, Feature 1 and Feature 5)
    timezone: text("timezone").notNull().default("UTC"),
    /** Null = no default reminder (the initial state). */
    defaultReminderOffsetMinutes: integer("default_reminder_offset_minutes"),
    emailRemindersEnabled: boolean("email_reminders_enabled").notNull().default(true),

    // Onboarding (Section 5.1)
    onboardingCompletedAt: instant("onboarding_completed_at"),
    onboardingChecklistDismissedAt: instant("onboarding_checklist_dismissed_at"),

    // Metrics (Section 11)
    lastActiveAt: instant("last_active_at"),

    // Soft delete (Feature 1). On deletion the original email moves to
    // `deleted_email` and `email` is replaced with a unique placeholder,
    // so the address can be registered again.
    deletedAt: instant("deleted_at"),
    deletedEmail: text("deleted_email"),

    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check("users_email_lowercase", sql`${t.email} = lower(${t.email})`),
    check("users_full_name_not_blank", sql`char_length(btrim(${t.name})) between 1 and 120`),
    check(
      "users_default_reminder_offset_range",
      sql`${t.defaultReminderOffsetMinutes} is null or ${t.defaultReminderOffsetMinutes} between 0 and 10080`,
    ),
    check(
      "users_soft_delete_consistent",
      sql`(${t.deletedAt} is null) = (${t.deletedEmail} is null)`,
    ),
  ],
);

export const sessions = pgTable(
  "sessions",
  {
    id: id(),
    expiresAt: instant("expires_at").notNull(),
    token: text("token").notNull().unique(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("sessions_user_id_idx").on(t.userId)],
);

export const accounts = pgTable(
  "accounts",
  {
    id: id(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: instant("access_token_expires_at"),
    refreshTokenExpiresAt: instant("refresh_token_expires_at"),
    scope: text("scope"),
    /** Password hash for the email/password provider. Never expose. */
    password: text("password"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("accounts_user_id_idx").on(t.userId)],
);

export const verifications = pgTable(
  "verifications",
  {
    id: id(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: instant("expires_at").notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("verifications_identifier_idx").on(t.identifier)],
);
