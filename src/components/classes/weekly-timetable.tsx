import Link from "next/link";
import { DAY_NAMES, formatDate } from "@/lib/dates";
import { groupByWeekday, timesOverlap, type ScheduleLike, type Slot } from "@/lib/timetable";

type Entry = Slot & { schedule: ScheduleLike };

/**
 * Weekly timetable. Phones: one list per day. Large screens: seven columns.
 * Classes that overlap are placed side by side in a row (scope: warn, don't block).
 */
export function WeeklyTimetable({
  schedules,
  today,
  todayWeekday,
}: {
  schedules: ScheduleLike[];
  today: string;
  todayWeekday: number;
}) {
  const days = groupByWeekday(schedules);

  return (
    <ol className="grid gap-4 lg:grid-cols-7 lg:gap-2">
      {days.map((entries, day) => {
        const isToday = day === todayWeekday;
        return (
          <li
            key={DAY_NAMES[day]}
            aria-label={DAY_NAMES[day]}
            className={entries.length === 0 ? "hidden lg:block" : undefined}
          >
            <h3 className={`mb-2 text-sm font-semibold ${isToday ? "text-primary" : "text-muted"}`}>
              {DAY_NAMES[day]}
              {isToday ? <span className="ml-1 font-normal">(today)</span> : null}
            </h3>
            <div className="flex flex-col gap-2">
              {clusterOverlaps(entries).map((cluster) => (
                <div
                  key={`${cluster[0].schedule.id}-${cluster[0].startTime}`}
                  className="flex gap-2"
                >
                  {cluster.map((entry) => (
                    <ClassCard
                      key={`${entry.schedule.id}-${entry.startTime}`}
                      entry={entry}
                      clash={cluster.length > 1}
                      today={today}
                    />
                  ))}
                </div>
              ))}
              {entries.length === 0 ? <p className="text-xs text-muted">No classes</p> : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function ClassCard({ entry, clash, today }: { entry: Entry; clash: boolean; today: string }) {
  const { schedule } = entry;
  const notStarted = schedule.startDate > today;

  return (
    <Link
      href={`/timetable/${schedule.id}/edit`}
      className={`block min-w-0 flex-1 rounded-lg border bg-surface p-3 hover:border-primary focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none lg:p-2 ${
        clash ? "border-warning/60" : "border-line"
      }`}
    >
      <p className="text-xs font-medium text-muted tabular-nums">
        {entry.startTime}–{entry.endTime}
      </p>
      <p className="mt-0.5 font-semibold break-words lg:text-sm">{schedule.courseName}</p>
      {schedule.courseCode || schedule.venue ? (
        <p className="text-xs break-words text-muted">
          {[schedule.courseCode, schedule.venue].filter(Boolean).join(" · ")}
        </p>
      ) : null}
      {clash ? <p className="mt-1 text-xs font-medium text-warning">Clash</p> : null}
      {notStarted ? (
        <p className="mt-1 text-xs text-muted">Starts {formatDate(schedule.startDate)}</p>
      ) : null}
    </Link>
  );
}

/** Groups a day's (start-sorted) entries into runs of mutually overlapping classes. */
function clusterOverlaps(entries: Entry[]): Entry[][] {
  const clusters: Entry[][] = [];
  for (const entry of entries) {
    const current = clusters.at(-1);
    if (current?.some((other) => timesOverlap(other, entry))) current.push(entry);
    else clusters.push([entry]);
  }
  return clusters;
}
