import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    // fileURLToPath (not URL.pathname) so paths with spaces/brackets resolve.
    alias: [
      { find: /^@\//, replacement: `${fileURLToPath(new URL("./src/", import.meta.url))}` },
      // "server-only" throws when imported outside Next.js; tests run server code directly.
      {
        find: /^server-only$/,
        replacement: fileURLToPath(new URL("./tests/support/server-only.ts", import.meta.url)),
      },
    ],
  },
  test: {
    environment: "node",
    projects: [
      {
        extends: true,
        test: {
          name: "unit",
          include: ["tests/unit/**/*.test.ts", "src/**/*.test.ts"],
        },
      },
      {
        // Needs PostgreSQL with migrations applied (`pnpm services:up && pnpm db:migrate`).
        extends: true,
        test: {
          name: "integration",
          include: ["tests/integration/**/*.test.ts"],
          setupFiles: ["tests/integration/setup.ts"],
        },
      },
    ],
  },
});
