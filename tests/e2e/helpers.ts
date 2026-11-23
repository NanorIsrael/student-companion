import { randomUUID } from "node:crypto";
import { expect, type APIRequestContext, type Page } from "@playwright/test";

export const PASSWORD = "correct-horse-battery";

const MAILPIT_URL = process.env.MAILPIT_URL ?? "http://localhost:8025";

/**
 * Navigates and waits until the page is idle (hydrated), so form interactions
 * aren't lost while the dev server is still compiling or hydrating.
 */
export async function open(page: Page, path: string) {
  await page.goto(path);
  await page.waitForLoadState("networkidle");
}

/** Form-level alert/status messages (scoped to <main>, excluding Next's route announcer). */
export const formAlert = (page: Page) => page.getByRole("main").getByRole("alert");
export const formStatus = (page: Page) => page.getByRole("main").getByRole("status");

/** Visible form control by its exact label (hidden previous pages may stay mounted). */
export const field = (page: Page, label: string) =>
  page.getByRole("main").getByLabel(label, { exact: true }).filter({ visible: true });

/** A local calendar date (YYYY-MM-DD) `offsetDays` from today, in the browser's zone. */
export function isoDate(offsetDays: number): string {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

export function uniqueEmail(): string {
  return `e2e-${randomUUID()}@example.com`;
}

/** Registers a new account through the UI and lands on the first setup step. */
export async function registerOnly(page: Page, email = uniqueEmail(), name = "Ama Mensah") {
  await open(page, "/register");
  await page.getByLabel("Full name").fill(name);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/welcome$/);
  return { email, name };
}

/** Registers, skips the onboarding setup and waits for the dashboard. */
export async function register(page: Page, email = uniqueEmail(), name = "Ama Mensah") {
  await registerOnly(page, email, name);
  await page.getByRole("button", { name: "Skip setup" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  return { email, name };
}

export async function login(page: Page, email: string, password = PASSWORD) {
  await open(page, "/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
}

export async function signOut(page: Page) {
  await open(page, "/profile");
  await page.getByRole("main").getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login$/);
}

/** Polls Mailpit for the newest message sent to `to` and returns its plain-text body. */
export async function latestEmailText(request: APIRequestContext, to: string): Promise<string> {
  let text = "";
  await expect
    .poll(
      async () => {
        const search = await request.get(`${MAILPIT_URL}/api/v1/search`, {
          params: { query: `to:"${to}"` },
        });
        const { messages } = (await search.json()) as { messages: { ID: string }[] };
        if (!messages?.length) return false;
        const message = await request.get(`${MAILPIT_URL}/api/v1/message/${messages[0].ID}`);
        text = ((await message.json()) as { Text: string }).Text;
        return true;
      },
      { timeout: 15_000, message: `No email arrived for ${to}` },
    )
    .toBe(true);
  return text;
}
