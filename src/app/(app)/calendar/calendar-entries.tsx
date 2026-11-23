import Link from "next/link";
import type { ClassEntry, DayRow, TaskEntry } from "@/lib/calendar";
import { TASK_TYPE_META } from "@/lib/task-display";

/**
 * Calendar entries. Tasks show their type's icon and label, classes a "Class"
 * label, so colour is never the only way to tell them apart (scope Feature 4).
 */

export function DayRows({ rows, compact = false }: { rows: DayRow[]; compact?: boolean }) {
  return (
    <ul className="flex flex-col gap-2">
      {rows.map((row) =>
        row.kind === "task" ? (
          <li key={`task-${row.task.id}`}>
            <TaskItem task={row.task} compact={compact} />
          </li>
        ) : (
          <li
            key={`classes-${row.classes[0].scheduleId}-${row.time}`}
            className="flex gap-2"
            aria-label={row.classes.length > 1 ? "Classes at the same time" : undefined}
          >
            {row.classes.map((entry) => (
              <ClassItem
                key={`${entry.scheduleId}-${entry.startTime}`}
                entry={entry}
                clash={row.classes.length > 1}
                compact={compact}
              />
            ))}
          </li>
        ),
      )}
    </ul>
  );
}

function TaskItem({ task, compact }: { task: TaskEntry; compact: boolean }) {
  const meta = TASK_TYPE_META[task.type];
  const completed = task.status === "completed";
  return (
    <Link
      href={`/tasks/${task.id}`}
      className={`block rounded-lg border-l-4 bg-surface p-2 ring-1 hover:ring-primary focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none ${
        task.overdue ? "border-danger ring-danger/30" : "border-primary ring-line"
      } ${completed ? "opacity-70" : ""}`}
    >
      <span className="flex flex-wrap items-center gap-x-2 text-xs">
        <span className={`rounded-full px-1.5 py-0.5 font-semibold ${meta.badge}`}>
          <span aria-hidden>{meta.icon} </span>
          {meta.label}
        </span>
        <span className="text-muted tabular-nums">
          {task.type === "test" || task.type === "examination" ? "Starts" : "Due"} {task.time}
        </span>
        {task.overdue ? <span className="font-semibold text-danger">Overdue</span> : null}
        {completed ? <span className="font-semibold text-muted">Done</span> : null}
      </span>
      <span
        className={`mt-1 block font-medium break-words ${compact ? "text-sm" : ""} ${
          completed ? "line-through" : ""
        }`}
      >
        {task.title}
      </span>
      {task.courseName && !compact ? (
        <span className="block text-sm break-words text-muted">{task.courseName}</span>
      ) : null}
    </Link>
  );
}

function ClassItem({
  entry,
  clash,
  compact,
}: {
  entry: ClassEntry;
  clash: boolean;
  compact: boolean;
}) {
  return (
    <Link
      href={`/timetable/${entry.scheduleId}/edit`}
      className={`block min-w-0 flex-1 rounded-lg border-l-4 bg-line/40 p-2 hover:bg-line/70 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none ${
        clash ? "border-warning" : "border-muted"
      }`}
    >
      <span className="flex flex-wrap items-center gap-x-2 text-xs">
        <span className="font-semibold">
          <span aria-hidden>🏫 </span>Class
        </span>
        <span className="text-muted tabular-nums">
          {entry.startTime}–{entry.endTime}
        </span>
        {clash ? <span className="font-semibold text-warning">Clash</span> : null}
      </span>
      <span className={`mt-1 block font-medium break-words ${compact ? "text-sm" : ""}`}>
        {entry.courseName}
      </span>
      {entry.venue && !compact ? (
        <span className="block text-sm break-words text-muted">{entry.venue}</span>
      ) : null}
    </Link>
  );
}
