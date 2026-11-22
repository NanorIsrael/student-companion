import { relations } from "drizzle-orm";
import { academicTasks, classSchedules, classSlots, courses } from "./academics";
import { accounts, sessions, users } from "./auth";
import { notifications, reminders } from "./notifications";

/** Relations for Drizzle's relational query API (`db.query.*`). */

export const usersRelations = relations(users, ({ many }) => ({
  sessions: many(sessions),
  accounts: many(accounts),
  courses: many(courses),
  classSchedules: many(classSchedules),
  academicTasks: many(academicTasks),
  reminders: many(reminders),
  notifications: many(notifications),
}));

export const sessionsRelations = relations(sessions, ({ one }) => ({
  user: one(users, { fields: [sessions.userId], references: [users.id] }),
}));

export const accountsRelations = relations(accounts, ({ one }) => ({
  user: one(users, { fields: [accounts.userId], references: [users.id] }),
}));

export const coursesRelations = relations(courses, ({ one, many }) => ({
  user: one(users, { fields: [courses.userId], references: [users.id] }),
  classSchedules: many(classSchedules),
  academicTasks: many(academicTasks),
}));

export const classSchedulesRelations = relations(classSchedules, ({ one, many }) => ({
  user: one(users, { fields: [classSchedules.userId], references: [users.id] }),
  course: one(courses, { fields: [classSchedules.courseId], references: [courses.id] }),
  slots: many(classSlots),
}));

export const classSlotsRelations = relations(classSlots, ({ one }) => ({
  classSchedule: one(classSchedules, {
    fields: [classSlots.classScheduleId],
    references: [classSchedules.id],
  }),
}));

export const academicTasksRelations = relations(academicTasks, ({ one, many }) => ({
  user: one(users, { fields: [academicTasks.userId], references: [users.id] }),
  course: one(courses, { fields: [academicTasks.courseId], references: [courses.id] }),
  reminders: many(reminders),
}));

export const remindersRelations = relations(reminders, ({ one }) => ({
  user: one(users, { fields: [reminders.userId], references: [users.id] }),
  task: one(academicTasks, { fields: [reminders.taskId], references: [academicTasks.id] }),
}));

export const notificationsRelations = relations(notifications, ({ one }) => ({
  user: one(users, { fields: [notifications.userId], references: [users.id] }),
  reminder: one(reminders, { fields: [notifications.reminderId], references: [reminders.id] }),
  relatedTask: one(academicTasks, {
    fields: [notifications.relatedTaskId],
    references: [academicTasks.id],
  }),
}));
