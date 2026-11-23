import { expect, test, type Page } from "@playwright/test";
import { field, formAlert, formStatus, isoDate, open, registerOnly } from "./helpers";

const main = (page: Page) => page.getByRole("main");
const checklist = (page: Page) => main(page).getByRole("region", { name: "Get started" });

async function fillSlot(page: Page, day: string, start: string, end: string) {
  const slot = main(page).getByRole("group", { name: "Class time 1" }).filter({ visible: true });
  await slot.getByLabel("Day").selectOption(day);
  await slot.getByLabel("Starts").fill(start);
  await slot.getByLabel("Ends").fill(end);
}

test("guided setup: term dates, rapid class entry, next deadline", async ({ page }) => {
  await registerOnly(page);
  const term = { start: isoDate(-7), end: isoDate(100) };

  // Step 1: term dates.
  await expect(page.getByRole("progressbar", { name: "Setup progress" })).toHaveAttribute(
    "aria-valuenow",
    "1",
  );
  await field(page, "First day of classes").fill(term.start);
  await field(page, "Last day of classes").fill(term.end);
  await main(page).getByRole("button", { name: "Continue" }).click();

  // Step 2: the term dates are pre-filled; "Save & add another" keeps venue and dates.
  await expect(page.getByRole("heading", { level: 1, name: "Add your classes" })).toBeVisible();
  await expect(field(page, "First day")).toHaveValue(term.start);
  await expect(field(page, "Last day")).toHaveValue(term.end);
  await field(page, "Course name").fill("Data Structures");
  await field(page, "Venue (optional)").fill("LT 1");
  await fillSlot(page, "Monday", "10:00", "12:00");
  await main(page).getByRole("button", { name: "Save & add another" }).click();

  await expect(formStatus(page)).toHaveText(
    "Data Structures saved. Add your next class, or continue.",
  );
  await expect(field(page, "Course name")).toHaveValue("");
  await expect(field(page, "Venue (optional)")).toHaveValue("LT 1");
  await expect(field(page, "First day")).toHaveValue(term.start);
  const soFar = main(page).getByRole("region", { name: /Your timetable so far \(1 class\)/ });
  await expect(soFar).toContainText("Data Structures");

  // Clash warnings appear inline during setup too.
  await field(page, "Course name").fill("Statistics");
  await fillSlot(page, "Monday", "11:00", "12:30");
  await main(page).getByRole("button", { name: "Save and continue" }).click();
  await expect(formAlert(page)).toContainText("Data Structures (Mon 10:00–12:00)");
  await main(page).getByRole("button", { name: "Save anyway", exact: true }).click();

  // Step 3: next deadline and a default reminder.
  await expect(page.getByRole("heading", { level: 1, name: "What's due next?" })).toBeVisible();
  await field(page, "Title").fill("Statistics assignment 1");
  await field(page, "Due date").fill(isoDate(5));
  await field(page, "Email me before deadlines").selectOption("1 day before");
  await main(page).getByRole("button", { name: "Finish setup" }).click();

  // Dashboard: everything on the checklist is done, so it is gone.
  await expect(page).toHaveURL(/\/dashboard\?welcome=1$/);
  await expect(formStatus(page).first()).toHaveText("You're all set. This is your dashboard.");
  await expect(checklist(page)).toHaveCount(0);
  await expect(main(page).getByRole("region", { name: /Next 7 days/ })).toContainText(
    "Statistics assignment 1",
  );

  // The new default reminder was applied to the task.
  await main(page).getByRole("link", { name: "Statistics assignment 1" }).click();
  await expect(main(page).locator("dl")).toContainText("1 day before:");
});

test("skipping setup leaves a checklist that can be dismissed", async ({ page }) => {
  await registerOnly(page);
  await page.getByRole("button", { name: "Skip setup" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);

  await expect(checklist(page)).toContainText("0 of 3 done");
  await expect(checklist(page).getByRole("link", { name: /Add your classes/ })).toBeVisible();
  await expect(
    checklist(page).getByRole("link", { name: /Set a default reminder/ }),
  ).toHaveAttribute("href", "/profile");

  // Doing an item ticks it off.
  await open(page, "/profile");
  await field(page, "Default reminder for new tasks").selectOption("1 hour before");
  await main(page).getByRole("button", { name: "Save changes" }).click();
  await expect(formStatus(page)).toHaveText("Profile saved.");
  await open(page, "/dashboard");
  await expect(checklist(page)).toContainText("1 of 3 done");
  await expect(checklist(page)).toContainText("Set a default reminder (done)");

  await checklist(page).getByRole("button", { name: "Dismiss" }).click();
  await expect(checklist(page)).toHaveCount(0);
  await open(page, "/dashboard");
  await expect(checklist(page)).toHaveCount(0);
});

test("step 3 can be finished without adding anything", async ({ page }) => {
  await registerOnly(page);
  await main(page).getByRole("link", { name: "Skip this step" }).click();
  await main(page).getByRole("link", { name: "Skip to next step" }).click();
  await main(page).getByRole("button", { name: "Finish setup" }).click();
  await expect(page).toHaveURL(/\/dashboard\?welcome=1$/);
  await expect(checklist(page)).toContainText("0 of 3 done");
  // Setup is finished, so the checklist no longer offers it.
  await expect(checklist(page).getByRole("link", { name: /guided setup/ })).toHaveCount(0);
});

test("setup requires signing in", async ({ page }) => {
  await page.goto("/welcome");
  await expect(page).toHaveURL(/\/login\?next=%2Fwelcome$/);
});
