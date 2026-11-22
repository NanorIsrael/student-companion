import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  foreignKey,
  index,
  integer,
  pgTable,
  smallint,
  text,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import { academicTasks } from "./academics";
import { users } from "./auth";
import { createdAt, id, instant, updatedAt } from "./columns";
import { notificationTypeEnum, reminderStatusEnum } from "./enums";

/**
 * A scheduled reminder for a task, processed by the reminder worker.
 *
 * Duplicate prevention (Feature 5):
 * - unique (task_id, remind_at): no duplicate reminder records;
 * - the worker claims rows atomically (pending → processing, SKIP LOCKED);
 * - notifications.reminder_id is unique: at most one notification per reminder.
 */
export const reminders = pgTable(
  "reminders",
  {
    id: id(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    taskId: uuid("task_id").notNull(),
    remindAt: instant("remind_at").notNull(),
    /** Minutes before the due date for preset reminders; null for custom times. */
    offsetMinutes: integer("offset_minutes"),
    status: reminderStatusEnum("status").notNull().default("pending"),
    attempts: smallint("attempts").notNull().default(0),
    /** When the worker claimed it; used to recover reminders stuck after a crash. */
    processingStartedAt: instant("processing_started_at"),
    sentAt: instant("sent_at"),
    /** Internal diagnostics only — never shown to users. */
    lastError: text("last_error"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    // The reminder must belong to a task owned by the same user.
    foreignKey({
      name: "reminders_task_owner_fk",
      columns: [t.taskId, t.userId],
      foreignColumns: [academicTasks.id, academicTasks.userId],
    }).onDelete("cascade"),
    unique("reminders_task_remind_at_unique").on(t.taskId, t.remindAt),
    check(
      "reminders_offset_non_negative",
      sql`${t.offsetMinutes} is null or ${t.offsetMinutes} >= 0`,
    ),
    check("reminders_attempts_non_negative", sql`${t.attempts} >= 0`),
    check("reminders_sent_has_sent_at", sql`${t.status} <> 'sent' or ${t.sentAt} is not null`),
    check(
      "reminders_processing_has_started_at",
      sql`${t.status} <> 'processing' or ${t.processingStartedAt} is not null`,
    ),
    // Worker queries: due pending reminders, and stuck processing ones.
    index("reminders_pending_due_idx")
      .on(t.remindAt)
      .where(sql`${t.status} = 'pending'`),
    index("reminders_processing_idx")
      .on(t.processingStartedAt)
      .where(sql`${t.status} = 'processing'`),
  ],
);

/** In-app notification history. Rows outlive deleted tasks (links set to null). */
export const notifications = pgTable(
  "notifications",
  {
    id: id(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    reminderId: uuid("reminder_id"),
    relatedTaskId: uuid("related_task_id").references(() => academicTasks.id, {
      onDelete: "set null",
    }),
    type: notificationTypeEnum("notification_type").notNull().default("task_reminder"),
    title: text("title").notNull(),
    message: text("message").notNull(),
    isRead: boolean("is_read").notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [
    // DEFERRABLE INITIALLY DEFERRED is added in migration 0002 (not expressible here);
    // without it, deleting a task fails because two cascades touch the same row.
    foreignKey({
      name: "notifications_reminder_fk",
      columns: [t.reminderId],
      foreignColumns: [reminders.id],
    }).onDelete("set null"),
    unique("notifications_reminder_id_unique").on(t.reminderId),
    index("notifications_user_created_idx").on(t.userId, t.createdAt.desc()),
    // Supports ON DELETE SET NULL when a task is deleted.
    index("notifications_related_task_id_idx").on(t.relatedTaskId),
    index("notifications_user_unread_idx")
      .on(t.userId)
      .where(sql`${t.isRead} = false`),
  ],
);
