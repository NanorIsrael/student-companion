import Link from "next/link";
import { type CalendarDay, type CalendarView, startOfWeek } from "@/lib/calendar";
import {
  DAY_NAMES,
  DAY_SHORT_NAMES,
  addDays,
  dayOfWeek,
  formatDate,
  formatLongDate,
  formatMonth,
} from "@/lib/dates";
import { DayRows } from "./calendar-entries";

export function calendarHref(view: CalendarView | null, date: string) {
  const query = new URLSearchParams({ date });
  if (view) query.set("view", view);
  return `/calendar?${query}`;
}

function summary(day: CalendarDay) {
  const parts = [];
  if (day.taskCount) parts.push(`${day.taskCount} ${day.taskCount === 1 ? "task" : "tasks"}`);
  if (day.classCount) {
    parts.push(`${day.classCount} ${day.classCount === 1 ? "class" : "classes"}`);
  }
  return parts.length ? parts.join(", ") : "nothing scheduled";
}

/** Title, previous/next/today and the view switcher. */
export function CalendarToolbar({
  view,
  explicitView,
  date,
  today,
  previous,
  next,
}: {
  view: CalendarView;
  /** null in automatic mode (links keep it automatic). */
  explicitView: CalendarView | null;
  date: string;
  today: string;
  previous: string;
  next: string;
}) {
  const title =
    view === "day"
      ? formatLongDate(date)
      : view === "week"
        ? `Week of ${formatDate(startOfWeek(date))}`
        : formatMonth(date);
  const unit = view === "day" ? "day" : view;
  const navButton =
    "inline-flex size-11 items-center justify-center rounded-lg border border-line bg-surface hover:bg-line/50 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none";

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-2">
        <Link
          href={calendarHref(explicitView, previous)}
          aria-label={`Previous ${unit}`}
          className={navButton}
        >
          <span aria-hidden>‹</span>
        </Link>
        <Link
          href={calendarHref(explicitView, next)}
          aria-label={`Next ${unit}`}
          className={navButton}
        >
          <span aria-hidden>›</span>
        </Link>
        <h2 className="ml-1 text-lg font-semibold" aria-live="polite">
          {title}
        </h2>
      </div>
      <div className="flex items-center gap-2">
        <Link
          href={calendarHref(explicitView, today)}
          className="inline-flex min-h-11 items-center rounded-lg border border-line bg-surface px-3 text-sm font-semibold hover:bg-line/50 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
        >
          Today
        </Link>
        <nav aria-label="Calendar view">
          <ul className="flex rounded-lg border border-line bg-surface p-0.5">
            {(["day", "week", "month"] as const).map((option) => (
              <li key={option}>
                <Link
                  href={calendarHref(option, date)}
                  aria-current={option === view ? "page" : undefined}
                  className={`inline-flex min-h-10 items-center rounded-md px-3 text-sm font-medium capitalize focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none ${
                    option === view
                      ? "bg-primary text-primary-foreground"
                      : "text-muted hover:text-foreground"
                  }`}
                >
                  {option}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </div>
  );
}

/** Phone-first day agenda with a week strip to move between days. */
export function DayView({
  days,
  date,
  today,
  explicitView,
}: {
  days: CalendarDay[];
  date: string;
  today: string;
  explicitView: CalendarView | null;
}) {
  const weekStart = startOfWeek(date);
  const week = days.filter((day) => day.date >= weekStart && day.date <= addDays(weekStart, 6));
  const selected = days.find((day) => day.date === date);

  return (
    <div className="flex flex-col gap-4">
      <nav aria-label="Days this week">
        <ol className="grid grid-cols-7 gap-1">
          {week.map((day) => {
            const isSelected = day.date === date;
            const isToday = day.date === today;
            const busy = day.taskCount + day.classCount > 0;
            return (
              <li key={day.date}>
                <Link
                  href={calendarHref(explicitView, day.date)}
                  aria-current={isSelected ? "date" : undefined}
                  className={`flex min-h-14 flex-col items-center justify-center rounded-lg text-sm focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none ${
                    isSelected
                      ? "bg-primary text-primary-foreground"
                      : isToday
                        ? "font-semibold text-primary ring-1 ring-primary"
                        : "hover:bg-line/50"
                  }`}
                >
                  {/* Screen readers get the full date; the letter and number are visual. */}
                  <span className="sr-only">
                    {`${formatLongDate(day.date, false)}${isToday ? " (today)" : ""}: ${summary(day)}`}
                  </span>
                  <span aria-hidden className="text-xs">
                    {DAY_SHORT_NAMES[dayOfWeek(day.date)].slice(0, 1)}
                  </span>
                  <span aria-hidden className="tabular-nums">
                    {Number(day.date.slice(8))}
                  </span>
                  <span
                    aria-hidden
                    className={`mt-0.5 size-1.5 rounded-full ${busy ? (isSelected ? "bg-primary-foreground" : "bg-primary") : "bg-transparent"}`}
                  />
                </Link>
              </li>
            );
          })}
        </ol>
      </nav>

      <section aria-label={formatLongDate(date)}>
        {selected && selected.rows.length > 0 ? (
          <DayRows rows={selected.rows} />
        ) : (
          <p className="rounded-xl border border-dashed border-line bg-surface p-6 text-center text-sm text-muted">
            Nothing scheduled{date === today ? " today" : ""}.
          </p>
        )}
      </section>
    </div>
  );
}

/** Seven days: stacked on phones, columns on large screens. */
export function WeekView({ days, today }: { days: CalendarDay[]; today: string }) {
  return (
    <ol className="grid gap-4 lg:grid-cols-7 lg:gap-2">
      {days.map((day) => {
        const isToday = day.date === today;
        return (
          <li key={day.date} aria-label={`${formatLongDate(day.date, false)}: ${summary(day)}`}>
            <Link
              href={calendarHref("day", day.date)}
              className={`mb-2 flex min-h-11 items-baseline gap-1.5 rounded-lg px-1 text-sm font-semibold hover:underline lg:min-h-0 lg:flex-col lg:gap-0 ${
                isToday ? "text-primary" : "text-muted"
              }`}
            >
              <span>{DAY_NAMES[dayOfWeek(day.date)]}</span>
              <span className="font-normal tabular-nums">
                {formatDate(day.date).replace(/ \d{4}$/, "")}
                {isToday ? " · today" : ""}
              </span>
            </Link>
            {day.rows.length > 0 ? (
              <DayRows rows={day.rows} compact />
            ) : (
              <p className="px-1 text-xs text-muted">Nothing scheduled</p>
            )}
          </li>
        );
      })}
    </ol>
  );
}

const MONTH_CELL_LIMIT = 3;

/**
 * Month grid. Large screens list each day's tasks (classes as a count, since
 * weekly classes would fill every cell); phones show dots. Every day links to
 * its day view.
 */
export function MonthView({
  days,
  month,
  today,
}: {
  days: CalendarDay[];
  month: string;
  today: string;
}) {
  const weeks: CalendarDay[][] = [];
  for (let i = 0; i < days.length; i += 7) weeks.push(days.slice(i, i + 7));

  return (
    <div className="overflow-hidden rounded-xl border border-line bg-surface">
      <div
        className="grid grid-cols-7 border-b border-line text-center text-xs font-semibold text-muted"
        aria-hidden
      >
        {DAY_SHORT_NAMES.map((name) => (
          <div key={name} className="py-2">
            {name}
          </div>
        ))}
      </div>
      <ol className="grid grid-cols-7">
        {weeks.flat().map((day) => {
          const inMonth = day.date.slice(0, 7) === month.slice(0, 7);
          const isToday = day.date === today;
          const tasks = day.rows.flatMap((row) => (row.kind === "task" ? [row.task] : []));
          return (
            <li
              key={day.date}
              className={`min-h-16 border-r border-b border-line p-1 last:border-r-0 sm:min-h-28 ${
                inMonth ? "" : "bg-line/30 text-muted"
              } [&:nth-child(7n)]:border-r-0`}
            >
              <Link
                href={calendarHref("day", day.date)}
                className="flex h-full flex-col gap-1 rounded focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
              >
                <span className="sr-only">
                  {`${formatLongDate(day.date)}${isToday ? " (today)" : ""}: ${summary(day)}`}
                </span>
                <span
                  aria-hidden
                  className={`inline-flex size-7 items-center justify-center self-center rounded-full text-sm tabular-nums sm:self-start ${
                    isToday ? "bg-primary font-semibold text-primary-foreground" : ""
                  }`}
                >
                  {Number(day.date.slice(8))}
                </span>
                {/* Phones: dots for tasks (overdue in red) and classes. */}
                <span className="flex justify-center gap-0.5 sm:hidden" aria-hidden>
                  {tasks.slice(0, 3).map((task) => (
                    <span
                      key={task.id}
                      className={`size-1.5 rounded-full ${task.overdue ? "bg-danger" : "bg-primary"}`}
                    />
                  ))}
                  {day.classCount > 0 ? <span className="size-1.5 rounded-full bg-muted" /> : null}
                </span>
                {/* Larger screens: task titles and a class count. */}
                <span className="hidden flex-col gap-0.5 text-xs sm:flex" aria-hidden>
                  {tasks.slice(0, MONTH_CELL_LIMIT).map((task) => (
                    <span
                      key={task.id}
                      className={`truncate rounded px-1 ${task.overdue ? "bg-danger/10 text-danger" : "bg-primary/10"} ${
                        task.status === "completed" ? "line-through opacity-70" : ""
                      }`}
                    >
                      {task.title}
                    </span>
                  ))}
                  {tasks.length > MONTH_CELL_LIMIT ? (
                    <span className="px-1 text-muted">+{tasks.length - MONTH_CELL_LIMIT} more</span>
                  ) : null}
                  {day.classCount > 0 ? (
                    <span className="px-1 text-muted">
                      {day.classCount} {day.classCount === 1 ? "class" : "classes"}
                    </span>
                  ) : null}
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
