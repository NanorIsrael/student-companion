-- Deleting a task cascades along two paths that both touch notifications:
--   academic_tasks -> notifications.related_task_id (SET NULL)
--   academic_tasks -> reminders (CASCADE) -> notifications.reminder_id (SET NULL)
-- Checked immediately, the first update is validated before the second path has
-- nulled reminder_id, and the delete fails. Deferring the check to commit fixes it.
-- Drizzle's schema DSL cannot express DEFERRABLE, so it lives in this migration.
ALTER TABLE "notifications" ALTER CONSTRAINT "notifications_reminder_fk" DEFERRABLE INITIALLY DEFERRED;
