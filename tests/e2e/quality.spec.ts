import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { field, isoDate, open, register, registerOnly, signOut } from "./helpers";

/**
 * Cross-cutting quality checks (scope 6.4, 6.5, section 10 "General Quality"):
 * every main page passes automated WCAG 2.1 AA checks and, on phones, fits a
 * 360px-wide screen without horizontal scrolling.
 */

const main = (page: Page) => page.getByRole("main");

async function expectAccessibleAndFits(page: Page, path: string) {
  await open(page, path);
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  const summary = results.violations.map(
    (violation) =>
      `${violation.id}: ${violation.help} → ${violation.nodes
        .slice(0, 3)
        .map((node) => node.target.join(" "))
        .join(", ")}`,
  );
  expect(summary, `accessibility violations on ${path}`).toEqual([]);

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow, `horizontal scroll on ${path}`).toBeLessThanOrEqual(0);
}

test.beforeEach(async ({ page }, testInfo) => {
  // The smallest supported phone width (scope 6.4).
  if (testInfo.project.name === "mobile") await page.setViewportSize({ width: 360, height: 740 });
});

test("signed-out pages", async ({ page }) => {
  for (const path of ["/login", "/register", "/forgot-password"]) {
    await expectAccessibleAndFits(page, path);
  }
});

test("onboarding setup", async ({ page }) => {
  await registerOnly(page);
  for (const path of ["/welcome", "/welcome/classes", "/welcome/deadline"]) {
    await expectAccessibleAndFits(page, path);
  }
});

test("signed-in pages with data", async ({ page }) => {
  await register(page);

  // A class today and a task, so lists, timetable and calendar have content.
  const weekday = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"][
    (new Date().getDay() + 6) % 7
  ];
  await open(page, "/timetable/new");
  await field(page, "Course name").fill("Data Structures");
  const slot = main(page).getByRole("group", { name: "Class time 1" }).filter({ visible: true });
  await slot.getByLabel("Day").selectOption(weekday);
  await slot.getByLabel("Starts").fill("10:00");
  await slot.getByLabel("Ends").fill("12:00");
  await field(page, "First day").fill(isoDate(-30));
  await field(page, "Last day").fill(isoDate(60));
  await main(page).getByRole("button", { name: "Save class" }).click();
  await expect(page).toHaveURL(/\/timetable\?saved=/);

  await open(page, "/tasks/new");
  await field(page, "Title").fill("Statistics assignment 1");
  await field(page, "Due date").fill(isoDate(2));
  await main(page).getByRole("button", { name: "Add task" }).click();
  await expect(page).toHaveURL(/\/tasks\?added=1$/);
  await main(page).getByRole("link", { name: "Statistics assignment 1" }).first().click();
  await expect(page).toHaveURL(/\/tasks\/[0-9a-f-]+$/);
  const taskPath = new URL(page.url()).pathname;

  for (const path of [
    "/dashboard",
    "/timetable",
    "/timetable/new",
    "/tasks",
    "/tasks/new",
    taskPath,
    `${taskPath}/edit`,
    "/calendar",
    "/calendar?view=day",
    "/calendar?view=week",
    "/calendar?view=month",
    "/notifications",
    "/profile",
    "/does-not-exist",
  ]) {
    await expectAccessibleAndFits(page, path);
  }

  await signOut(page);
});
