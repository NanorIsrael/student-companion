import { expect, test, type Page } from "@playwright/test";
import { field, isoDate, open, register } from "./helpers";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const todayName = () => DAYS[(new Date().getDay() + 6) % 7];
const main = (page: Page) => page.getByRole("main");

async function addClass(page: Page, name: string, start: string, end: string, clash = false) {
  await open(page, "/timetable/new");
  await field(page, "Course name").fill(name);
  const slot = main(page).getByRole("group", { name: "Class time 1" }).filter({ visible: true });
  await slot.getByLabel("Day").selectOption(todayName());
  await slot.getByLabel("Starts").fill(start);
  await slot.getByLabel("Ends").fill(end);
  await field(page, "First day").fill(isoDate(-30));
  await field(page, "Last day").fill(isoDate(60));
  await main(page).getByRole("button", { name: "Save class" }).click();
  if (clash) await main(page).getByRole("button", { name: "Save anyway", exact: true }).click();
  await expect(page).toHaveURL(/\/timetable\?saved=/);
}

async function addTask(page: Page, title: string, dueDate: string, dueTime: string, type = "") {
  await open(page, "/tasks/new");
  await field(page, "Title").fill(title);
  await field(page, "Due date").fill(dueDate);
  await field(page, "Time").fill(dueTime);
  if (type) {
    await page.getByText("More details").click();
    await main(page)
      .getByRole("radio", { name: new RegExp(type) })
      .check();
  }
  await main(page).getByRole("button", { name: "Add task" }).click();
  await expect(page).toHaveURL(/\/tasks\?added=1$/);
}

test("calendar shows classes, deadlines and exams across views", async ({ page }) => {
  await register(page);
  await addClass(page, "Data Structures", "00:00", "00:30");
  await addClass(page, "Statistics", "00:15", "01:00", true);
  await addTask(page, "Essay draft", isoDate(0), "23:59");
  await addTask(page, "Final exam", isoDate(14), "09:00", "Exam");

  // Day view: today's classes (side by side, flagged as a clash) and the deadline.
  await open(page, `/calendar?view=day`);
  const today = main(page).getByRole("region");
  await expect(today.getByRole("link", { name: /Class.*Data Structures/ })).toBeVisible();
  await expect(today.getByRole("link", { name: /Class.*Statistics/ })).toBeVisible();
  await expect(today.getByText("Clash")).toHaveCount(2);
  const essay = today.getByRole("link", { name: /Essay draft/ });
  await expect(essay).toContainText("Assignment");
  await expect(essay).toContainText("Due 23:59");
  await expect(
    main(page)
      .getByRole("navigation", { name: "Days this week" })
      .getByRole("link", {
        name: /\(today\): 1 task, 2 classes/,
      }),
  ).toBeVisible();

  // Selecting an entry opens its details.
  await essay.click();
  await expect(page.getByRole("heading", { level: 1, name: "Essay draft" })).toBeVisible();

  // Week view: navigate forward two weeks to the exam.
  await open(page, `/calendar?view=week`);
  await expect(main(page).getByRole("link", { name: /Essay draft/ })).toBeVisible();
  const title = main(page).getByRole("heading", { level: 2 });
  const thisWeek = await title.textContent();
  await main(page).getByRole("link", { name: "Next week" }).click();
  await expect(title).not.toHaveText(thisWeek ?? "");
  await main(page).getByRole("link", { name: "Next week" }).click();
  const exam = main(page).getByRole("link", { name: /Final exam/ });
  await expect(exam).toContainText("Exam");
  await expect(exam).toContainText("Starts 09:00");
  await main(page).getByRole("link", { name: "Today" }).click();
  await expect(title).toHaveText(thisWeek ?? "");

  // Month view: each day summarises its tasks and classes and opens the day view.
  await main(page)
    .getByRole("navigation", { name: "Calendar view" })
    .getByRole("link", { name: "Month" })
    .click();
  const todayCell = main(page).getByRole("link", { name: /\(today\): 1 task, 2 classes/ });
  await expect(todayCell).toBeVisible();
  await todayCell.click();
  await expect(page).toHaveURL(/view=day/);
  await expect(
    main(page)
      .getByRole("region")
      .getByRole("link", { name: /Essay draft/ }),
  ).toBeVisible();
});

test("automatic view: day agenda on phones, week on larger screens", async ({ page }, testInfo) => {
  await register(page);
  await open(page, "/calendar");
  if (testInfo.project.name === "mobile") {
    await expect(main(page).getByRole("navigation", { name: "Days this week" })).toBeVisible();
    await expect(main(page).getByText("Nothing scheduled today.")).toBeVisible();
  } else {
    await expect(main(page).getByRole("heading", { level: 2, name: /^Week of / })).toBeVisible();
    await expect(main(page).getByRole("navigation", { name: "Days this week" })).toBeHidden();
  }
});

test("calendar views do not scroll horizontally", async ({ page }) => {
  await register(page);
  for (const view of ["day", "week", "month"]) {
    await open(page, `/calendar?view=${view}`);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, view).toBeLessThanOrEqual(0);
  }
});
