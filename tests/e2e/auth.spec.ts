import { expect, test } from "@playwright/test";
import {
  PASSWORD,
  formAlert,
  formStatus,
  latestEmailText,
  login,
  open,
  register,
  signOut,
  uniqueEmail,
} from "./helpers";

// Requires Postgres and Mailpit (`pnpm services:up`).

test.describe("registration and login", () => {
  test("a new student registers and lands on the dashboard", async ({ page }) => {
    await register(page, uniqueEmail(), "Ama Mensah");
    await expect(page.getByText("Hi Ama")).toBeVisible();
  });

  test("registering twice with the same email shows an error", async ({ page }) => {
    const { email } = await register(page);
    await signOut(page);

    await open(page, "/register");
    await page.getByLabel("Full name").fill("Someone Else");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill(PASSWORD);
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page.getByText("An account with this email already exists")).toBeVisible();
  });

  test("logging out, then back in", async ({ page }) => {
    const { email } = await register(page);
    await signOut(page);

    await login(page, email, "not-the-password");
    await expect(formAlert(page)).toHaveText("Incorrect email or password.");

    await login(page, email);
    await expect(page).toHaveURL(/\/dashboard$/);
  });

  test("signed-out visitors are sent to login and returned afterwards", async ({ page }) => {
    const { email } = await register(page);
    await signOut(page);

    await page.goto("/tasks");
    await expect(page).toHaveURL(/\/login\?next=%2Ftasks$/);
    await page.waitForLoadState("networkidle");

    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill(PASSWORD);
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/tasks$/);
  });
});

test("password reset by email", async ({ page, request }) => {
  const { email } = await register(page);
  await signOut(page);

  await open(page, "/login");
  await page.getByRole("link", { name: "Forgot password?" }).click();
  await expect(page).toHaveURL(/\/forgot-password$/);
  await page.waitForLoadState("networkidle");
  // getByRole skips the previous page, which Next keeps mounted but hidden after client navigation.
  await page.getByRole("textbox", { name: "Email" }).fill(email);
  await page.getByRole("button", { name: "Send reset link" }).click();
  await expect(formStatus(page)).toContainText("If an account exists");

  const body = await latestEmailText(request, email);
  const resetUrl = body.match(/https?:\/\/\S+/)?.[0];
  expect(resetUrl).toBeTruthy();

  await open(page, resetUrl!);
  await expect(page).toHaveURL(/\/reset-password\?token=/);
  await page.getByLabel("New password", { exact: true }).fill("a-brand-new-password");
  await page.getByLabel("Confirm new password").fill("a-brand-new-password");
  await page.getByRole("button", { name: "Save new password" }).click();

  await expect(page).toHaveURL(/\/login\?reset=1$/);
  await expect(formStatus(page)).toContainText("Your password has been reset");

  await login(page, email, PASSWORD);
  await expect(formAlert(page)).toHaveText("Incorrect email or password.");
  await login(page, email, "a-brand-new-password");
  await expect(page).toHaveURL(/\/dashboard$/);

  // The link is single-use.
  await page.goto(resetUrl!);
  await expect(page.getByText("This reset link is invalid or has expired")).toBeVisible();
});

test.describe("profile", () => {
  test("updating name, time zone and reminder preferences", async ({ page }) => {
    await register(page);
    await open(page, "/profile");

    await page.getByLabel("Full name").fill("Ama Serwaa Mensah");
    await page.getByLabel("Time zone").selectOption("Africa/Accra");
    await page.getByLabel("Default reminder for new tasks").selectOption({ label: "1 day before" });
    await page.getByLabel("Send reminders by email").uncheck();
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(formStatus(page)).toHaveText("Profile saved.");

    await page.reload();
    await expect(page.getByLabel("Full name")).toHaveValue("Ama Serwaa Mensah");
    await expect(page.getByLabel("Time zone")).toHaveValue("Africa/Accra");
    await expect(page.getByLabel("Default reminder for new tasks")).toHaveValue("1440");
    await expect(page.getByLabel("Send reminders by email")).not.toBeChecked();
  });

  test("changing the password", async ({ page }) => {
    const { email } = await register(page);
    await open(page, "/profile");

    await page.getByLabel("Current password").fill("wrong-password");
    await page.getByLabel("New password", { exact: true }).fill("another-new-password");
    await page.getByLabel("Confirm new password").fill("another-new-password");
    await page.getByRole("button", { name: "Change password" }).click();
    await expect(page.getByText("Your current password is incorrect.")).toBeVisible();

    await page.getByLabel("Current password").fill(PASSWORD);
    await page.getByLabel("New password", { exact: true }).fill("another-new-password");
    await page.getByLabel("Confirm new password").fill("another-new-password");
    await page.getByRole("button", { name: "Change password" }).click();
    await expect(page).toHaveURL(/\/profile\?passwordChanged=1$/);
    await expect(formStatus(page)).toContainText("Password changed");

    await signOut(page);
    await login(page, email, "another-new-password");
    await expect(page).toHaveURL(/\/dashboard$/);
  });

  test("deleting the account (soft delete)", async ({ page }) => {
    const { email } = await register(page);
    await open(page, "/profile");

    await page.getByRole("button", { name: "Delete my account…" }).click();
    await page.getByLabel("Enter your password to confirm").fill("wrong-password");
    await page.getByRole("button", { name: "Permanently delete account" }).click();
    await expect(page.getByText("Incorrect password.")).toBeVisible();

    await page.getByLabel("Enter your password to confirm").fill(PASSWORD);
    await page.getByRole("button", { name: "Permanently delete account" }).click();
    await expect(page).toHaveURL(/\/login\?deleted=1$/);
    await expect(formStatus(page)).toHaveText("Your account has been deleted.");

    // The session is gone and the account can't sign in.
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login/);
    await login(page, email);
    await expect(formAlert(page)).toHaveText("Incorrect email or password.");

    // The email address can be used for a new account.
    await register(page, email);
  });
});
