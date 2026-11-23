/**
 * Reminder worker: a separate long-running process (tech-stack.md §3.3).
 *
 *   pnpm worker          poll every REMINDER_POLL_INTERVAL_MS (default 60 s)
 *   pnpm worker --once   process due reminders once and exit (tests, cron)
 *
 * Several workers may run at once: reminders are claimed with SKIP LOCKED.
 */
import { setTimeout as sleep } from "node:timers/promises";
import { db } from "@/db";
import { env } from "@/lib/env";
import { sendEmail } from "@/server/email/send-email";
import { runReminderBatch, type BatchSummary } from "@/server/reminders/reminder-processor";

const once = process.argv.includes("--once");
let stopping = false;

function log(summary: BatchSummary) {
  const total = Object.values(summary).reduce((sum, n) => sum + n, 0);
  if (total > 0 || once) {
    console.log(`[reminders] ${new Date().toISOString()} ${JSON.stringify(summary)}`);
  }
}

async function runOnce() {
  try {
    log(await runReminderBatch({ db, sendEmail, appBaseUrl: env.APP_BASE_URL }));
  } catch (error) {
    // e.g. database briefly unavailable: try again on the next tick.
    console.error("[reminders] batch failed", error);
    if (once) process.exitCode = 1;
  }
}

async function main() {
  if (once) {
    await runOnce();
  } else {
    console.log(`[reminders] worker started, polling every ${env.REMINDER_POLL_INTERVAL_MS} ms`);
    for (const signal of ["SIGINT", "SIGTERM"] as const) {
      process.on(signal, () => {
        console.log(`[reminders] ${signal} received, finishing the current batch`);
        stopping = true;
      });
    }
    while (!stopping) {
      await runOnce();
      // Sleep in short steps so a shutdown signal is handled promptly.
      for (let waited = 0; waited < env.REMINDER_POLL_INTERVAL_MS && !stopping; waited += 1000) {
        await sleep(Math.min(1000, env.REMINDER_POLL_INTERVAL_MS - waited));
      }
    }
  }
  await db.$client.end();
}

void main();
