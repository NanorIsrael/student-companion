import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * Guards against adding a required environment variable to src/lib/env.ts
 * without documenting it in .env.example.
 */
describe(".env.example", () => {
  const example = readFileSync(new URL("../../.env.example", import.meta.url), "utf8");
  const envSource = readFileSync(new URL("../../src/lib/env.ts", import.meta.url), "utf8");

  const requiredVars = [...envSource.matchAll(/^\s{2}([A-Z][A-Z0-9_]+):/gm)]
    .map((m) => m[1])
    .filter((name) => name !== "NODE_ENV");

  it("finds the variables declared in env.ts", () => {
    expect(requiredVars.length).toBeGreaterThan(0);
  });

  it.each(requiredVars)("documents %s", (name) => {
    expect(example).toMatch(new RegExp(`^${name}=`, "m"));
  });
});
