import { randomUUID } from "node:crypto";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool, type PoolClient } from "pg";
import { afterAll } from "vitest";
import * as schema from "@/db/schema";
import type { Transaction } from "@/db/types";

/**
 * Test database helpers. Each test runs inside a transaction that is rolled
 * back afterwards, so tests never leave data behind and can run in any order.
 * Services that open their own transaction get a nested one (a savepoint).
 */

export type TestDb = Transaction;

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

afterAll(async () => {
  await pool.end();
});

type Ctx = { db: TestDb; client: PoolClient };

class RollbackSignal extends Error {}

export async function withRollback(fn: (ctx: Ctx) => Promise<void>): Promise<void> {
  const client = await pool.connect();
  try {
    await drizzle({ client, schema }).transaction(async (tx) => {
      await fn({ db: tx, client });
      throw new RollbackSignal(); // always roll back
    });
  } catch (error) {
    if (!(error instanceof RollbackSignal)) throw error;
  } finally {
    client.release();
  }
}

type PgError = { code?: string; constraint?: string; message: string };

/**
 * Runs `fn` inside a savepoint and returns the PostgreSQL error it raised
 * (the transaction stays usable afterwards). Fails if no error is raised.
 */
export async function expectDbError(
  client: PoolClient,
  fn: () => Promise<unknown>,
): Promise<PgError> {
  await client.query("SAVEPOINT expect_error");
  try {
    await fn();
  } catch (error) {
    await client.query("ROLLBACK TO SAVEPOINT expect_error");
    // Drizzle wraps driver errors; the PostgreSQL error is the cause.
    const cause = (error as { cause?: PgError }).cause;
    return cause ?? (error as PgError);
  }
  await client.query("RELEASE SAVEPOINT expect_error");
  throw new Error("Expected a database error, but the statement succeeded");
}

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

export async function createUser(
  db: TestDb,
  overrides: Partial<typeof schema.users.$inferInsert> = {},
) {
  const [user] = await db
    .insert(schema.users)
    .values({ name: "Ama Mensah", email: `ama-${randomUUID()}@example.com`, ...overrides })
    .returning();
  return user;
}

export async function createCourse(
  db: TestDb,
  userId: string,
  overrides: Partial<typeof schema.courses.$inferInsert> = {},
) {
  const [course] = await db
    .insert(schema.courses)
    .values({ userId, name: `Course ${randomUUID().slice(0, 8)}`, code: "CSC 201", ...overrides })
    .returning();
  return course;
}

export async function createTask(
  db: TestDb,
  userId: string,
  overrides: Partial<typeof schema.academicTasks.$inferInsert> = {},
) {
  const [task] = await db
    .insert(schema.academicTasks)
    .values({
      userId,
      title: "Data structures assignment",
      dueAt: new Date("2027-03-01T17:00:00Z"),
      ...overrides,
    })
    .returning();
  return task;
}
