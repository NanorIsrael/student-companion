import { expect, test } from "@playwright/test";
import { register } from "./helpers";

const sections = ["Dashboard", "Timetable", "Tasks", "Calendar"];

test("signed-out visitors to the home page are sent to login", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/login\?next=%2Fdashboard$/);
  await expect(page.getByRole("heading", { level: 1, name: "Log in" })).toBeVisible();
});

test("primary navigation reaches every section", async ({ page }) => {
  await register(page);
  const nav = page.getByRole("navigation", { name: "Primary" }).filter({ visible: true });

  for (const name of sections) {
    await nav.getByRole("link", { name }).click();
    await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
    await expect(nav.getByRole("link", { name })).toHaveAttribute("aria-current", "page");
  }
});

test("pages do not scroll horizontally", async ({ page }) => {
  for (const path of ["/login", "/register"]) {
    await page.goto(path);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, path).toBeLessThanOrEqual(0);
  }

  await register(page);
  for (const path of ["/dashboard", "/profile"]) {
    await page.goto(path);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, path).toBeLessThanOrEqual(0);
  }
});
