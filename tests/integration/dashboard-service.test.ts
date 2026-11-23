import { describe, expect, it } from "vitest";
import { notifications } from "@/db/schema";
import { getDashboard } from "@/server/dashboard/dashboard-service";
import { setTaskCompleted } from "@/server/tasks/task-service";
import { createTask, createUser, withRollback } from "./db";

describe("dashboard", () => {
  it("collects attention tasks, recent completions, counts and unread notifications", () =>
    withRollback(async ({ db }) => {
      const user = await createUser(db, { timezone: "UTC" });
      const other = await createUser(db, { timezone: "UTC" });
      const now = new Date("2027-03-01T12:00:00Z");
      const at = (iso: string) => new Date(iso);

      await createTask(db, user.id, { title: "Overdue", dueAt: at("2027-02-27T12:00:00Z") });
      await createTask(db, user.id, { title: "Today", dueAt: at("2027-03-01T18:00:00Z") });
      await createTask(db, user.id, { title: "Soon", dueAt: at("2027-03-05T09:00:00Z") });
      await createTask(db, user.id, { title: "Later", dueAt: at("2027-03-20T09:00:00Z") });
      const recent = await createTask(db, user.id, {
        title: "Recent",
        dueAt: at("2027-03-02T09:00:00Z"),
      });
      await setTaskCompleted(db, user.id, recent.id, true, at("2027-02-28T10:00:00Z"));
      const old = await createTask(db, user.id, {
        title: "Old",
        dueAt: at("2027-02-01T09:00:00Z"),
      });
      await setTaskCompleted(db, user.id, old.id, true, at("2027-02-10T10:00:00Z"));
      await createTask(db, other.id, { title: "Not mine", dueAt: at("2027-03-01T18:00:00Z") });
      await db
        .insert(notifications)
        .values({ userId: user.id, title: "Today", message: "Assignment" });

      const dashboard = await getDashboard(db, user, now);

      const titles = (tasks: { title: string }[]) => tasks.map((t) => t.title);
      expect(titles(dashboard.tasks.overdue)).toEqual(["Overdue"]);
      expect(titles(dashboard.tasks.today)).toEqual(["Today"]);
      expect(titles(dashboard.tasks.upcoming)).toEqual(["Soon"]);
      expect(titles(dashboard.recentlyCompleted)).toEqual(["Recent"]);
      expect(dashboard.counts).toEqual({ pending: 4, overdue: 1, completed: 2 });
      expect(dashboard.unread).toBe(1);
      expect(dashboard.hasClasses).toBe(false);
    }));
});
