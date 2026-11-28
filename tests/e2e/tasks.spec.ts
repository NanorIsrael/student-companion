import { expect, test, type Page } from "@playwright/test";
import { field, formAlert, formStatus, isoDate, open, register } from "./helpers";

const main = (page: Page) => page.getByRole("main");
const taskList = (page: Page) => main(page).getByRole("list", { name: "Tasks" });

async function quickAdd(page: Page, title: string, dueDate: string, dueTime = "") {
  await open(page, "/tasks/new");
  await field(page, "Title").fill(title);
  await field(page, "Due date").fill(dueDate);
  if (dueTime) await field(page, "Time").fill(dueTime);
  await main(page).getByRole("button", { name: "Add task" }).click();
  await expect(page).toHaveURL(/\/tasks\?added=1$/);
}

test("quick add with just a title and due date", async ({ page }, testInfo) => {
  await register(page);
  await open(page, "/tasks");
  await expect(page.getByText("Nothing to do")).toBeVisible();

  if (testInfo.project.name === "mobile") {
    // The floating button is the quick-capture entry point on phones.
    await page.getByRole("link", { name: "Add task", exact: true }).last().click();
  } else {
    await main(page).getByRole("link", { name: "Add task" }).click();
  }
  await expect(page.getByRole("heading", { level: 1, name: "Add task" })).toBeVisible();
  await expect(page.getByText("No reminders.")).toBeVisible(); // no default reminder set
  await field(page, "Title").fill("Read chapter 4");
  await field(page, "Due date").fill(isoDate(1));
  await main(page).getByRole("button", { name: "Add task" }).click();

  await expect(page).toHaveURL(/\/tasks\?added=1$/);
  await expect(formStatus(page)).toHaveText("Task added.");
  const card = taskList(page).getByRole("listitem").filter({ hasText: "Read chapter 4" });
  await expect(card).toContainText("Assignment");
  await expect(card).toContainText("Due tomorrow");
  await expect(card).toContainText("23:59");
});

test("full task form with course, type, priority and reminders", async ({ page }) => {
  await register(page);

  // Default reminder from the profile is pre-filled on new tasks.
  await open(page, "/profile");
  await field(page, "Default reminder for new tasks").selectOption("1 day before");
  await main(page).getByRole("button", { name: "Save changes" }).click();
  await expect(formStatus(page)).toHaveText("Profile saved.");

  // Courses come from the timetable.
  await open(page, "/timetable/new");
  await field(page, "Course name").fill("Statistics");
  await field(page, "Course code (optional)").fill("STA 110");
  const slot = main(page).getByRole("group", { name: "Class time 1" }).filter({ visible: true });
  await slot.getByLabel("Starts").fill("08:00");
  await slot.getByLabel("Ends").fill("09:00");
  await field(page, "First day").fill(isoDate(-7));
  await field(page, "Last day").fill(isoDate(60));
  await main(page).getByRole("button", { name: "Save class" }).click();
  await expect(page).toHaveURL(/\/timetable\?saved=/);

  await open(page, "/tasks/new");
  await expect(main(page).getByRole("combobox", { name: "Reminder 1" })).toHaveValue("1440");
  await field(page, "Title").fill("Mid-semester exam");
  await field(page, "Due date").fill(isoDate(5));
  await field(page, "Time").fill("09:00");
  await page.getByText("More details").click();
  await main(page).getByRole("radio", { name: /Exam/ }).check();
  await field(page, "Course (optional)").selectOption({ label: "Statistics (STA 110)" });
  await main(page).getByRole("radio", { name: "High" }).check();
  await field(page, "Notes (optional)").fill("Main hall, bring a calculator");

  // A custom reminder in the past is rejected with a clear message.
  await main(page).getByRole("button", { name: "+ Add reminder" }).click();
  await main(page).getByRole("combobox", { name: "Reminder 2" }).selectOption("custom");
  await field(page, "Remind me at").fill(`${isoDate(-1)}T10:00`);
  await main(page).getByRole("button", { name: "Add task" }).click();
  await expect(formAlert(page)).toHaveText("Please fix the highlighted fields.");
  await expect(page.getByText("This reminder time has already passed.")).toBeVisible();
  await expect(field(page, "Title")).toHaveValue("Mid-semester exam");
  await expect(main(page).getByRole("radio", { name: /Exam/ })).toBeChecked();

  await field(page, "Remind me at").fill(`${isoDate(4)}T20:00`);
  await main(page).getByRole("button", { name: "Add task" }).click();
  await expect(page).toHaveURL(/\/tasks\?added=1$/);

  const card = taskList(page).getByRole("listitem").filter({ hasText: "Mid-semester exam" });
  await expect(card).toContainText("Exam");
  await expect(card).toContainText("High priority");
  await expect(card).toContainText("Statistics · STA 110");

  await card.getByRole("link", { name: "Mid-semester exam" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Mid-semester exam" })).toBeVisible();
  const details = main(page).locator("dl");
  await expect(details).toContainText("Starts");
  await expect(details).toContainText("Statistics (STA 110)");
  await expect(details).toContainText("1 day before:");
  await expect(details).toContainText("Custom:");
  await expect(details).toContainText("(Scheduled)");
  await expect(details).toContainText("Main hall, bring a calculator");

  // Filter by type and course.
  await quickAdd(page, "Essay", isoDate(3));
  await open(page, "/tasks?status=pending&type=examination");
  await expect(taskList(page).getByRole("listitem")).toHaveCount(1);
  await expect(taskList(page)).toContainText("Mid-semester exam");
});

test("complete, reopen, overdue, edit and delete", async ({ page }) => {
  await register(page);
  await quickAdd(page, "Lab report", isoDate(-1), "17:00");
  await quickAdd(page, "Group project", isoDate(10));

  // Overdue is derived from the due time.
  const lab = taskList(page).getByRole("listitem").filter({ hasText: "Lab report" });
  await expect(lab).toContainText("Overdue");
  await expect(main(page).getByRole("link", { name: /Overdue \(1\)/ })).toBeVisible();

  // Mark done from the list; it moves to Done.
  await lab.getByRole("button", { name: "Mark “Lab report” as done" }).click();
  await expect(lab).toHaveCount(0);
  await expect(main(page).getByRole("link", { name: /Overdue \(0\)/ })).toBeVisible();
  await main(page)
    .getByRole("link", { name: /Done \(1\)/ })
    .click();
  await expect(taskList(page)).toContainText("Lab report");
  await expect(taskList(page)).toContainText("Completed");

  // Reopen from the task page.
  await taskList(page).getByRole("link", { name: "Lab report" }).click();
  await main(page).getByRole("button", { name: "Reopen task" }).click();
  await expect(main(page).getByRole("button", { name: "Mark as done" })).toBeVisible();
  await expect(main(page)).toContainText("Overdue");

  // Edit the due date.
  await main(page).getByRole("link", { name: "Edit task" }).click();
  await expect(field(page, "Title")).toHaveValue("Lab report");
  await expect(field(page, "Time")).toHaveValue("17:00");
  await field(page, "Due date").fill(isoDate(2));
  await main(page).getByRole("button", { name: "Save task" }).click();
  await expect(formStatus(page)).toHaveText("Task saved.");
  await expect(main(page)).toContainText("Due in 2 days");

  // Delete.
  await main(page).getByRole("button", { name: "Delete task" }).click();
  await main(page).getByRole("button", { name: "Yes, delete task" }).click();
  await expect(page).toHaveURL(/\/tasks\?deleted=1$/);
  await expect(formStatus(page)).toHaveText("Task deleted.");
  await expect(taskList(page)).not.toContainText("Lab report");
  await expect(taskList(page)).toContainText("Group project");
});

test("an unknown task shows the not-found page", async ({ page }) => {
  await register(page);
  await open(page, "/tasks/00000000-0000-4000-8000-000000000000");
  await expect(
    page.getByText("This page doesn't exist, or it may have been deleted."),
  ).toBeVisible();
});

test("task pages do not scroll horizontally", async ({ page }) => {
  await register(page);
  for (const path of ["/tasks", "/tasks/new"]) {
    await open(page, path);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, path).toBeLessThanOrEqual(0);
  }
});
