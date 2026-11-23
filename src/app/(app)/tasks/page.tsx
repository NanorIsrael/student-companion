import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { EmptyState } from "@/components/empty-state";
import { inputClass } from "@/components/forms/form-field";
import { PageHeader } from "@/components/page-header";
import { db } from "@/db";
import { TASK_TYPE_META } from "@/lib/task-display";
import { TASK_TYPES } from "@/lib/validation/task";
import { requireUser } from "@/server/auth/session";
import { listCourses } from "@/server/courses/course-service";
import {
  countTasks,
  listTasks,
  type TaskFilter,
  type TaskStatusFilter,
} from "@/server/tasks/task-service";
import { PageSkeleton } from "../signed-in";
import { TaskCard } from "./task-card";

export const metadata: Metadata = { title: "Tasks" };

const STATUS_TABS: { value: TaskStatusFilter; label: string }[] = [
  { value: "pending", label: "To do" },
  { value: "overdue", label: "Overdue" },
  { value: "completed", label: "Done" },
  { value: "all", label: "All" },
];

const EMPTY_MESSAGES: Record<TaskStatusFilter, { title: string; message: string }> = {
  pending: { title: "Nothing to do", message: "Add assignments, tests and exams as they come up." },
  overdue: { title: "Nothing overdue", message: "You're on top of your deadlines." },
  completed: { title: "Nothing done yet", message: "Tasks you mark as done appear here." },
  all: { title: "No tasks yet", message: "Add assignments, tests and exams as they come up." },
};

export default function TasksPage({ searchParams }: PageProps<"/tasks">) {
  return (
    <>
      <PageHeader
        title="Tasks"
        description="Assignments, tests, exams and projects."
        actions={
          <Link
            href="/tasks/new"
            className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90 focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:outline-none"
          >
            Add task
          </Link>
        }
      />
      <Suspense fallback={<PageSkeleton />}>
        <TasksContent searchParams={searchParams} />
      </Suspense>
    </>
  );
}

function one(value: string | string[] | undefined): string | null {
  return typeof value === "string" && value !== "" ? value : null;
}

async function TasksContent({
  searchParams,
}: {
  searchParams: PageProps<"/tasks">["searchParams"];
}) {
  const user = await requireUser();
  const params = await searchParams;
  const now = new Date();

  const statusParam = one(params.status);
  const status = STATUS_TABS.some((tab) => tab.value === statusParam)
    ? (statusParam as TaskStatusFilter)
    : "pending";
  const typeParam = one(params.type);
  const type = TASK_TYPES.find((t) => t === typeParam) ?? null;
  const courseId = one(params.course);
  const filter: TaskFilter = { status, type, courseId };

  const [tasks, counts, courses] = await Promise.all([
    listTasks(db, user.id, filter, now),
    countTasks(db, user.id, now),
    listCourses(db, user.id),
  ]);

  const flash =
    params.added === "1" ? "Task added." : params.deleted === "1" ? "Task deleted." : null;
  const filtered = type !== null || courseId !== null;

  const tabHref = (value: TaskStatusFilter) => {
    const query = new URLSearchParams({ status: value });
    if (type) query.set("type", type);
    if (courseId) query.set("course", courseId);
    return `/tasks?${query}`;
  };
  const countFor = (value: TaskStatusFilter) =>
    value === "all" ? counts.pending + counts.completed : counts[value];

  return (
    <div className="flex flex-col gap-4">
      {flash ? (
        <p
          role="status"
          className="rounded-lg border border-primary/30 bg-primary/10 px-3 py-2 text-sm text-primary"
        >
          {flash}
        </p>
      ) : null}

      <nav aria-label="Task status" className="-mx-4 overflow-x-auto px-4">
        <ul className="flex gap-2">
          {STATUS_TABS.map((tab) => {
            const active = tab.value === status;
            return (
              <li key={tab.value}>
                <Link
                  href={tabHref(tab.value)}
                  aria-current={active ? "page" : undefined}
                  className={`inline-flex min-h-11 items-center gap-1.5 rounded-full border px-4 text-sm font-medium whitespace-nowrap focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none ${
                    active
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-line text-muted hover:text-foreground"
                  } ${tab.value === "overdue" && countFor("overdue") > 0 && !active ? "text-danger" : ""}`}
                >
                  {tab.label}
                  <span className="tabular-nums">({countFor(tab.value)})</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <details open={filtered} className="rounded-lg border border-line bg-surface">
        <summary className="flex min-h-11 cursor-pointer items-center px-3 text-sm font-medium">
          Filter by type or course{filtered ? " (on)" : ""}
        </summary>
        {/* A plain GET form: filters live in the URL and work without JavaScript. */}
        <form
          action="/tasks"
          className="flex flex-col gap-3 border-t border-line p-3 sm:flex-row sm:items-end"
        >
          <input type="hidden" name="status" value={status} />
          <div className="flex flex-1 flex-col gap-1.5">
            <label htmlFor="filter-type" className="text-sm font-medium">
              Type
            </label>
            <select id="filter-type" name="type" defaultValue={type ?? ""} className={inputClass}>
              <option value="">All types</option>
              {TASK_TYPES.map((t) => (
                <option key={t} value={t}>
                  {TASK_TYPE_META[t].label}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-1 flex-col gap-1.5">
            <label htmlFor="filter-course" className="text-sm font-medium">
              Course
            </label>
            <select
              id="filter-course"
              name="course"
              defaultValue={courseId ?? ""}
              className={inputClass}
            >
              <option value="">All courses</option>
              {courses.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              className="inline-flex min-h-11 flex-1 items-center justify-center rounded-lg border border-line px-4 text-sm font-semibold hover:bg-line/50 sm:flex-none"
            >
              Apply
            </button>
            {filtered ? (
              <Link
                href={`/tasks?status=${status}`}
                className="inline-flex min-h-11 items-center justify-center rounded-lg px-4 text-sm font-semibold text-muted hover:text-foreground"
              >
                Clear
              </Link>
            ) : null}
          </div>
        </form>
      </details>

      {tasks.length === 0 ? (
        filtered ? (
          <EmptyState title="No matching tasks" message="Try a different type or course." />
        ) : (
          <EmptyState {...EMPTY_MESSAGES[status]} />
        )
      ) : (
        <ul aria-label="Tasks" className="flex flex-col gap-2">
          {tasks.map((task) => (
            <TaskCard key={task.id} task={task} now={now} timeZone={user.timezone} />
          ))}
        </ul>
      )}
    </div>
  );
}
