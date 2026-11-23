import { expect, test, type Page } from "@playwright/test";
import { formAlert, formStatus, open, register } from "./helpers";

/** Visible form control by its exact label (hidden previous pages may stay mounted). */
const field = (page: Page, label: string) =>
  page.getByRole("main").getByLabel(label, { exact: true }).filter({ visible: true });

function isoDate(offsetDays: number) {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

const term = { start: isoDate(-14), end: isoDate(90) };
const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

async function fillSlot(page: Page, index: number, day: string, start: string, end: string) {
  const group = page
    .getByRole("main")
    .getByRole("group", { name: `Class time ${index + 1}` })
    .filter({ visible: true });
  await group.getByLabel("Day").selectOption(day);
  await group.getByLabel("Starts").fill(start);
  await group.getByLabel("Ends").fill(end);
}

async function fillClass(
  page: Page,
  { name, code = "", venue = "" }: { name: string; code?: string; venue?: string },
) {
  await field(page, "Course name").fill(name);
  await field(page, "Course code (optional)").fill(code);
  await field(page, "Venue (optional)").fill(venue);
}

test("add, clash-check, edit, duplicate and delete classes", async ({ page }) => {
  await register(page);
  await open(page, "/timetable");
  await expect(page.getByText("No classes yet")).toBeVisible();

  // One course, two weekly times, entered in one form.
  await page.getByRole("main").getByRole("link", { name: "Add class" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Add class" })).toBeVisible();
  await fillClass(page, { name: "Data Structures", code: "CSC 201", venue: "LT 1" });
  await fillSlot(page, 0, "Monday", "10:00", "12:00");
  await page.getByRole("button", { name: "+ Add another day" }).click();
  await fillSlot(page, 1, "Thursday", "10:00", "12:00");
  await field(page, "First day").fill(term.start);
  await field(page, "Last day").fill(term.end);
  await page.getByRole("button", { name: "Save & add another" }).click();

  // Rapid entry: back on a fresh form with term dates and venue carried over.
  await expect(formStatus(page)).toHaveText("Data Structures saved. Add your next class.");
  await expect(field(page, "Course name")).toHaveValue("");
  await expect(field(page, "Venue (optional)")).toHaveValue("LT 1");
  await expect(field(page, "First day")).toHaveValue(term.start);
  await expect(field(page, "Last day")).toHaveValue(term.end);

  // A clashing class warns but can still be saved.
  await fillClass(page, { name: "Statistics", venue: "Lab 2" });
  await fillSlot(page, 0, "Monday", "11:00", "13:00");
  await page.getByRole("button", { name: "Save class" }).click();
  await expect(formAlert(page)).toContainText("This class clashes with:");
  await expect(formAlert(page)).toContainText("Data Structures (Mon 10:00–12:00)");
  await expect(field(page, "Course name")).toHaveValue("Statistics");
  await page.getByRole("button", { name: "Save anyway", exact: true }).click();

  await expect(page).toHaveURL(/\/timetable\?saved=Statistics$/);
  await expect(formStatus(page)).toHaveText("Statistics saved.");
  const monday = page.getByRole("listitem", { name: "Monday" });
  await expect(monday.getByText("Clash")).toHaveCount(2);
  await expect(page.getByRole("listitem", { name: "Thursday" })).toContainText("Data Structures");
  await expect(page.getByRole("region", { name: "Your classes" })).toContainText(
    "Mon 10:00–12:00, Thu 10:00–12:00",
  );

  // Renaming from the class form renames the course.
  await page.getByRole("link", { name: "Edit Data Structures" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Edit class" })).toBeVisible();
  await expect(field(page, "Course code (optional)")).toHaveValue("CSC 201");
  await field(page, "Course name").fill("Algorithms");
  await page.getByRole("button", { name: "Save class" }).click();
  // Edits are clash-checked too (it still overlaps Statistics on Monday).
  await expect(formAlert(page)).toContainText("Statistics (Mon 11:00–13:00)");
  await page.getByRole("button", { name: "Save anyway", exact: true }).click();
  await expect(page).toHaveURL(/\/timetable\?saved=Algorithms$/);
  await expect(page.getByRole("link", { name: "Edit Algorithms" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Edit Data Structures" })).toHaveCount(0);

  // Duplicate copies every field.
  await page.getByRole("link", { name: "Duplicate Algorithms" }).click();
  await expect(page.getByText("Copied from Algorithms.")).toBeVisible();
  await expect(field(page, "Course name")).toHaveValue("Algorithms");
  await expect(field(page, "Course code (optional)")).toHaveValue("CSC 201");
  await expect(
    page.getByRole("group", { name: /Class time/ }).filter({ visible: true }),
  ).toHaveCount(2);
  await page.getByRole("main").getByRole("link", { name: "Cancel" }).click();

  // Two-step delete.
  await page.getByRole("link", { name: "Edit Statistics" }).click();
  await page.getByRole("button", { name: "Delete class" }).click();
  await page.getByRole("button", { name: "Yes, delete class" }).click();
  await expect(page).toHaveURL(/\/timetable\?deleted=1$/);
  await expect(formStatus(page)).toHaveText("Class deleted.");
  await expect(page.getByRole("link", { name: "Edit Statistics" })).toHaveCount(0);
  await expect(monday.getByText("Clash")).toHaveCount(0);
});

test("shows field errors and keeps what was typed", async ({ page }) => {
  await register(page);
  await open(page, "/timetable/new");
  await fillClass(page, { name: "Physics", venue: "Room 4" });
  await fillSlot(page, 0, DAYS[1], "14:00", "13:00");
  await field(page, "First day").fill(term.end);
  await field(page, "Last day").fill(term.start);
  await page.getByRole("button", { name: "Save class" }).click();

  await expect(formAlert(page)).toHaveText("Please fix the highlighted fields.");
  await expect(page.getByText("End time must be after the start time.")).toBeVisible();
  await expect(page.getByText("The end date must be on or after the start date.")).toBeVisible();
  await expect(field(page, "Course name")).toHaveValue("Physics");
  await expect(field(page, "Venue (optional)")).toHaveValue("Room 4");
  await expect(page).toHaveURL(/\/timetable\/new$/);
});

test("an unknown class shows the not-found page", async ({ page }) => {
  await register(page);
  await open(page, "/timetable/00000000-0000-4000-8000-000000000000/edit");
  await expect(page.getByText("This page could not be found.")).toBeVisible();
});

test("timetable pages do not scroll horizontally", async ({ page }) => {
  await register(page);
  for (const path of ["/timetable", "/timetable/new"]) {
    await open(page, path);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, path).toBeLessThanOrEqual(0);
  }
});
