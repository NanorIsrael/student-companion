                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   vimport { expect, test } from "@playwright/test";

// Requires the database to be running (`pnpm services:up` locally; a service container in CI).
test("health endpoint reports the database is reachable", async ({ request }) => {
  const response = await request.get("/api/health");
  expect(response.ok()).toBe(true);
  expect(await response.json()).toEqual({ status: "ok", database: "ok" });
});
