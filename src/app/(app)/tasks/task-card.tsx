import Link from "next/link";
import { formatInstant } from "@/lib/dates";
import { dueStatusLabel, isOverdue, TASK_TYPE_META } from "@/lib/task-display";
import type { TaskListItem } from "@/server/tasks/task-service";
import { CompleteToggle } from "./complete-toggle";

export function TypeBadge({ type }: { type: TaskListItem["type"] }) {
  const meta = TASK_TYPE_META[type];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${meta.badge}`}
    >
      <span aria-hidden>{meta.icon}</span>
      {meta.label}
    </span>
  );
}

/** One task in a list: done toggle, type, title, course and due time. */
export function TaskCard({
  task,
  now,
  timeZone,
}: {
  task: TaskListItem;
  now: Date;
  timeZone: string;
}) {
  const overdue = isOverdue(task, now);
  const completed = task.status === "completed";

  return (
    <li
      className={`flex items-start gap-1 rounded-xl border bg-surface py-2 pr-4 pl-1 ${
        overdue ? "border-danger/40" : "border-line"
      }`}
    >
      <CompleteToggle taskId={task.id} title={task.title} completed={completed} />
      <div className="min-w-0 flex-1 py-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <TypeBadge type={task.type} />
          {task.priority === "high" ? (
            <span className="text-xs font-semibold text-danger">High priority</span>
          ) : null}
        </div>
        <Link
          href={`/tasks/${task.id}`}
          className={`mt-1 block font-semibold break-words hover:underline focus-visible:underline focus-visible:outline-none ${
            completed ? "text-muted line-through" : ""
          }`}
        >
          {task.title}
        </Link>
        {task.courseName ? (
          <p className="text-sm break-words text-muted">
            {task.courseCode ? `${task.courseName} · ${task.courseCode}` : task.courseName}
          </p>
        ) : null}
        <p className={`mt-0.5 text-sm ${overdue ? "font-semibold text-danger" : "text-muted"}`}>
          <span>{dueStatusLabel(task, now, timeZone)}</span>
          <span aria-hidden> · </span>
          <span className="sr-only">, </span>
          <time dateTime={task.dueAt.toISOString()} className="tabular-nums">
            {formatInstant(task.dueAt, timeZone, false)}
          </time>
        </p>
      </div>
    </li>
  );
}
