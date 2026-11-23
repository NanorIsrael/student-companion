import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { db } from "@/db";
import { formatInstant } from "@/lib/dates";
import {
  dueStatusLabel,
  isOverdue,
  reminderPresetLabel,
  TASK_PRIORITY_LABELS,
} from "@/lib/task-display";
import { requireUser } from "@/server/auth/session";
import { getTask, type TaskReminder } from "@/server/tasks/task-service";
import { PageSkeleton } from "../../signed-in";
import { CompleteToggle } from "../complete-toggle";
import { DeleteTaskForm } from "../delete-task-form";
import { TypeBadge } from "../task-card";

export const metadata: Metadata = { title: "Task" };

/** Task details: the target of calendar entries and reminder links. */
export default function TaskPage({ params, searchParams }: PageProps<"/tasks/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <TaskContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

const REMINDER_STATUS_LABELS: Record<TaskReminder["status"], string> = {
  pending: "Scheduled",
  processing: "Sending",
  sent: "Sent",
  failed: "Not delivered",
  cancelled: "Cancelled",
};

async function TaskContent({
  params,
  searchParams,
}: {
  params: PageProps<"/tasks/[id]">["params"];
  searchParams: PageProps<"/tasks/[id]">["searchParams"];
}) {
  const user = await requireUser();
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const task = await getTask(db, user.id, id);
  if (!task) notFound();

  const now = new Date();
  const overdue = isOverdue(task, now);
  const tz = user.timezone;

  return (
    <article className="flex max-w-2xl flex-col gap-6">
      <Link
        href="/tasks"
        className="inline-flex min-h-11 items-center self-start text-sm font-medium text-muted hover:text-foreground"
      >
        ← All tasks
      </Link>

      {query.saved === "1" ? (
        <p
          role="status"
          className="rounded-lg border border-primary/30 bg-primary/10 px-3 py-2 text-sm text-primary"
        >
          Task saved.
        </p>
      ) : null}

      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <TypeBadge type={task.type} />
          <span className={`text-sm font-medium ${overdue ? "text-danger" : "text-muted"}`}>
            {dueStatusLabel(task, now, tz)}
          </span>
        </div>
        <h1 className="text-2xl font-semibold tracking-tight break-words">{task.title}</h1>
      </header>

      <dl className="grid gap-4 rounded-xl border border-line bg-surface p-4 sm:grid-cols-2 sm:p-6">
        <Detail label={task.type === "test" || task.type === "examination" ? "Starts" : "Due"}>
          <time dateTime={task.dueAt.toISOString()}>{formatInstant(task.dueAt, tz)}</time>
        </Detail>
        <Detail label="Course">
          {task.courseName
            ? task.courseCode
              ? `${task.courseName} (${task.courseCode})`
              : task.courseName
            : "None"}
        </Detail>
        <Detail label="Priority">{TASK_PRIORITY_LABELS[task.priority]}</Detail>
        {task.completedAt ? (
          <Detail label="Completed">{formatInstant(task.completedAt, tz)}</Detail>
        ) : null}
        <div className="sm:col-span-2">
          <Detail label="Reminders">
            {task.reminders.length === 0 ? (
              "None"
            ) : (
              <ul className="flex flex-col gap-1">
                {task.reminders.map((reminder) => (
                  <li key={reminder.id}>
                    {reminderPresetLabel(reminder.offsetMinutes) ?? "Custom"}:{" "}
                    {formatInstant(reminder.remindAt, tz)}{" "}
                    <span className="text-muted">({REMINDER_STATUS_LABELS[reminder.status]})</span>
                  </li>
                ))}
              </ul>
            )}
          </Detail>
        </div>
        {task.description ? (
          <div className="sm:col-span-2">
            <Detail label="Notes">
              <p className="break-words whitespace-pre-wrap">{task.description}</p>
            </Detail>
          </div>
        ) : null}
      </dl>

      <div className="flex flex-wrap gap-3">
        <CompleteToggle
          taskId={task.id}
          title={task.title}
          completed={task.status === "completed"}
          variant="button"
        />
        <Link
          href={`/tasks/${task.id}/edit`}
          className="inline-flex min-h-11 items-center justify-center rounded-lg border border-line bg-surface px-4 text-sm font-semibold hover:bg-line/50 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
        >
          Edit task
        </Link>
      </div>

      <div className="border-t border-line pt-6">
        <DeleteTaskForm taskId={task.id} title={task.title} />
      </div>
    </article>
  );
}

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-medium tracking-wide text-muted uppercase">{label}</dt>
      <dd className="mt-1">{children}</dd>
    </div>
  );
}
