import { pgEnum } from "drizzle-orm/pg-core";

/** Activity types (PROJECT_SCOPE.md, Feature 3). Tests and exams are tasks. */
export const taskTypeEnum = pgEnum("task_type", [
  "assignment",
  "test",
  "examination",
  "project",
  "other",
]);

export const taskPriorityEnum = pgEnum("task_priority", ["low", "medium", "high"]);

/** Overdue is derived (pending + due_at in the past), never stored. */
export const taskStatusEnum = pgEnum("task_status", ["pending", "completed"]);

export const reminderStatusEnum = pgEnum("reminder_status", [
  "pending",
  "processing",
  "sent",
  "failed",
  "cancelled",
]);

export const notificationTypeEnum = pgEnum("notification_type", ["task_reminder"]);

export type TaskType = (typeof taskTypeEnum.enumValues)[number];
export type TaskPriority = (typeof taskPriorityEnum.enumValues)[number];
export type TaskStatus = (typeof taskStatusEnum.enumValues)[number];
export type ReminderStatus = (typeof reminderStatusEnum.enumValues)[number];
export type NotificationType = (typeof notificationTypeEnum.enumValues)[number];
