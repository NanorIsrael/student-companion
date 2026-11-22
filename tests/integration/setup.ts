import { existsSync } from "node:fs";

// Vitest does not load .env into process.env; do it here (Node 22 built-in).
if (existsSync(".env")) process.loadEnvFile(".env");

if (!process.env.DATABASE_URL) {
  throw new Error(
    "DATABASE_URL is not set. Copy .env.example to .env before running integration tests.",
  );
}
