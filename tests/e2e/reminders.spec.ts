import { execFileSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";
import { Pool } from "pg";
import { field, isoDate, latestEmailText, open, register } from "./helpers";

/*
 * Full reminder path: a reminder saved in the browser is delivered by the real
 * worker process (`pnpm worker --once`), arriving in Mailpit and in the app.
 * Reminders must be in the future when saved, so the test then moves this
 * user's reminder into the past directly in the database.
 */

try {
  process.loadEnvFile(); // local runs; CI provides the variables
} catch {}

// Opened per worker run: Playwright may run this file's hooks more than once per process.
let pool: Pool;
test.beforeAll(() => {
  pool = new Pool({ connectionString: process.env.DATABASE_URL });
});
test.afterAll(() => pool.end());

const main = (page: Page) => page.getByRole("main");

function runWorkerOnce() {
  execFileSync(
    "npx",
    [
      "tsx",
      "--conditions=react-server",
      "--env-file-if-exists=.env",
      "src/worker/reminders.ts",
      "--once",
    ],
    {
      env: process.env,
      stdio: "pipe",
      timeout: 60_000,
    },
  );
}

test("a due reminder is emailed and shown as an in-app notification", async ({ page }) => {
  const { email } = await register(page);

  await open(page, "/tasks/new");
  await field(page, "Title").fill("Statistics problem set");
  await field(page, "Due date").fill(isoDate(3));
  await field(page, "Time").fill("17:00");
  await main(page).getByRole("button", { name: "+ Add reminder" }).click();
  await main(page).getByRole("combobox", { name: "Reminder 1" }).selectOption("1 day before");
  await main(page).getByRole("button", { name: "Add task" }).click();
  await expect(page).toHaveURL(/\/tasks\?added=1$/);

  await expect(
    page.getByRole("link", { name: "Notifications", exact: true }).first(),
  ).toBeVisible();

  await pool.query(
    `update reminders set remind_at = now() - interval '1 minute'
     where status = 'pending' and user_id = (select id from users where email = $1)`,
    [email],
  );
  runWorkerOnce();

  // Email: names the task and links to it.
  const text = await latestEmailText(page.request, email);
  expect(text).toContain("This is your reminder for: Statistics problem set");
  expect(text).toContain("Assignment");
  expect(text).toMatch(/Due: \w{3}, \d{1,2} \w{3} \d{4}, 17:00/);
  const taskUrl = text.match(/Open the task: (\S+)/)?.[1];
  expect(taskUrl).toMatch(/\/tasks\/[0-9a-f-]{36}$/);

  // In-app: unread count, then opening marks it read and goes to the task.
  await open(page, "/notifications");
  await expect(
    page.getByRole("link", { name: "Notifications, 1 unread" }).filter({ visible: true }),
  ).toBeVisible();
  await expect(main(page).getByRole("status")).toHaveText("1 unread");
  const item = main(page).getByRole("button", { name: /Reminder: Statistics problem set/ });
  await expect(item).toContainText("Unread");
  await item.click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Statistics problem set" }),
  ).toBeVisible();
  await expect(main(page).locator("dl")).toContainText("(Sent)");

  await open(page, "/notifications");
  await expect(main(page).getByRole("status")).toHaveText("All caught up.");
  await expect(main(page).getByRole("button", { name: "Mark all as read" })).toHaveCount(0);

  // The email link opens the task.
  await page.goto(taskUrl!.replace(/^https?:\/\/[^/]+/, ""));
  await expect(
    page.getByRole("heading", { level: 1, name: "Statistics problem set" }),
  ).toBeVisible();
});

test("mark all as read", async ({ page }) => {
  const { email } = await register(page);
  const { rows } = await pool.query<{ id: string }>("select id from users where email = $1", [
    email,
  ]);
  for (const title of ["Essay", "Lab report"]) {
    await pool.query(
      "insert into notifications (user_id, title, message) values ($1, $2, 'Assignment')",
      [rows[0].id, title],
    );
  }

  await open(page, "/notifications");
  await expect(main(page).getByRole("status")).toHaveText("2 unread");
  await main(page).getByRole("button", { name: "Mark all as read" }).click();
  await expect(main(page).getByRole("status")).toHaveText("All caught up.");
  await expect(
    main(page).getByRole("list", { name: "Notifications" }).getByRole("listitem"),
  ).toHaveCount(2);
  // A notification without a task (e.g. deleted) stays on the list when opened.
  await expect(main(page).getByText("task deleted")).toHaveCount(2);
});

test("empty notification list", async ({ page }) => {
  await register(page);
  await open(page, "/notifications");
  await expect(page.getByText("No notifications yet")).toBeVisible();
});
