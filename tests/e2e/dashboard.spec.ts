import { expect, test, type Page } from "@playwright/test";
import { field, isoDate, open, register } from "./helpers";

const main = (page: Page) => page.getByRole("main");
const section = (page: Page, name: RegExp) => main(page).getByRole("region", { name });

async function addTask(page: Page, title: string, dueDate: string, dueTime: string) {
  await open(page, "/tasks/new");
  await field(page, "Title").fill(title);
  await field(page, "Due date").fill(dueDate);
  await field(page, "Time").fill(dueTime);
  await main(page).getByRole("button", { name: "Add task" }).click();
  await expect(page).toHaveURL(/\/tasks\?added=1$/);
}

test("a new student sees the onboarding checklist", async ({ page }) => {
  await register(page);
  await expect(page.getByRole("heading", { level: 1, name: "Dashboard: Hi Ama" })).toBeVisible();
  const start = section(page, /Get started/);
  await expect(start.getByRole("link", { name: /Add your classes/ })).toHaveAttribute(
    "href",
    "/timetable/new",
  );
  await expect(start.getByRole("link", { name: /Add your first task/ })).toBeVisible();
  await expect(main(page).getByRole("link", { name: "Overdue 0" })).toBeVisible();
});

test("dashboard puts overdue first, then today and the week ahead", async ({ page }) => {
  await register(page);
  await addTask(page, "Lab report", isoDate(-2), "17:00");
  await addTask(page, "Reading quiz", isoDate(0), "23:59");
  await addTask(page, "Group project", isoDate(4), "12:00");
  await addTask(page, "Final essay", isoDate(30), "12:00");

  await open(page, "/dashboard");
  // Checklist: a task exists now, classes and a default reminder don't yet.
  await expect(section(page, /Get started/)).toContainText("1 of 3 done");
  await expect(main(page).getByRole("link", { name: "Overdue 1" })).toBeVisible();
  await expect(main(page).getByRole("link", { name: "To do 4" })).toBeVisible();

  const headings = (await main(page).getByRole("heading", { level: 2 }).allTextContents()).filter(
    (heading) => heading !== "Get started",
  );
  expect(headings.slice(0, 3)).toEqual(["Overdue (1)", "Due today (1)", "Next 7 days (1)"]);
  await expect(section(page, /Overdue/)).toContainText("Lab report");
  await expect(section(page, /Due today/)).toContainText("Reading quiz");
  await expect(section(page, /Next 7 days/)).toContainText("Group project");
  await expect(main(page)).not.toContainText("Final essay");
  await expect(section(page, /Next class/)).toContainText("No classes yet.");

  // Completing from the dashboard moves the task to "Recently completed".
  await section(page, /Overdue/)
    .getByRole("button", { name: "Mark “Lab report” as done" })
    .click();
  await expect(section(page, /Overdue/)).toHaveCount(0);
  await expect(section(page, /Recently completed/)).toContainText("Lab report");
  await expect(main(page).getByRole("link", { name: "Overdue 0" })).toBeVisible();
});

test("dashboard does not scroll horizontally", async ({ page }) => {
  await register(page);
  await addTask(
    page,
    "A task with a rather long title that should wrap nicely",
    isoDate(1),
    "09:00",
  );
  await open(page, "/dashboard");
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});
