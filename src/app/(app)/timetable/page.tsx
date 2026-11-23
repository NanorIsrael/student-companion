import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { db } from "@/db";
import { DAY_SHORT_NAMES, dayOfWeek, formatDate, nowInTimeZone } from "@/lib/dates";
import { splitByTerm, upcomingOccurrences } from "@/lib/timetable";
import { requireUser } from "@/server/auth/session";
import { listSchedules, type ClassSchedule } from "@/server/classes/class-service";
import { PageSkeleton } from "../signed-in";
import { WeeklyTimetable } from "@/components/classes/weekly-timetable";

export const metadata: Metadata = { title: "Timetable" };

const linkButton =
  "inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90 focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:outline-none";

export default function TimetablePage({ searchParams }: PageProps<"/timetable">) {
  return (
    <>
      <PageHeader
        title="Timetable"
        description="Your weekly class schedule."
        actions={
          <Link href="/timetable/new" className={linkButton}>
            Add class
          </Link>
        }
      />
      <Suspense fallback={<PageSkeleton />}>
        <TimetableContent searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function TimetableContent({
  searchParams,
}: {
  searchParams: PageProps<"/timetable">["searchParams"];
}) {
  const user = await requireUser();
  const params = await searchParams;
  const schedules = await listSchedules(db, user.id);
  const now = nowInTimeZone(user.timezone);

  const saved = typeof params.saved === "string" ? params.saved : null;
  const flash = saved ? `${saved} saved.` : params.deleted === "1" ? "Class deleted." : null;

  if (schedules.length === 0) {
    return (
      <div className="flex flex-col gap-4">
        <Flash message={flash} />
        <EmptyState
          title="No classes yet"
          message="Add your classes once and they repeat every week for the term."
        />
      </div>
    );
  }

  const { current, past } = splitByTerm(schedules, now.date);
  const upcoming = upcomingOccurrences(current, now, 5);

  return (
    <div className="flex flex-col gap-8">
      <Flash message={flash} />

      <section aria-labelledby="upcoming-heading">
        <h2 id="upcoming-heading" className="mb-3 text-lg font-semibold">
          Upcoming classes
        </h2>
        {upcoming.length === 0 ? (
          <p className="text-sm text-muted">No classes in the next four weeks.</p>
        ) : (
          <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
            {upcoming.map((occurrence) => (
              <li
                key={`${occurrence.scheduleId}-${occurrence.date}-${occurrence.startTime}`}
                className="flex items-baseline gap-3 px-4 py-3"
              >
                <span className="w-24 shrink-0 text-sm text-muted tabular-nums">
                  {occurrence.date === now.date
                    ? "Today"
                    : `${DAY_SHORT_NAMES[dayOfWeek(occurrence.date)]} ${formatDate(occurrence.date).replace(/ \d{4}$/, "")}`}
                  <br />
                  {occurrence.startTime}–{occurrence.endTime}
                </span>
                <span className="min-w-0">
                  <span className="block font-medium break-words">{occurrence.courseName}</span>
                  {occurrence.venue ? (
                    <span className="block text-sm break-words text-muted">{occurrence.venue}</span>
                  ) : null}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="week-heading">
        <h2 id="week-heading" className="mb-3 text-lg font-semibold">
          Weekly timetable
        </h2>
        {current.length === 0 ? (
          <p className="text-sm text-muted">All your classes have ended. Add this term&apos;s.</p>
        ) : (
          <WeeklyTimetable
            schedules={current}
            today={now.date}
            todayWeekday={dayOfWeek(now.date)}
          />
        )}
      </section>

      <section aria-labelledby="classes-heading">
        <h2 id="classes-heading" className="mb-3 text-lg font-semibold">
          Your classes
        </h2>
        <ClassList schedules={current} />
        {past.length > 0 ? (
          <details className="mt-4">
            <summary className="min-h-11 cursor-pointer py-2 text-sm font-medium text-muted">
              Past classes ({past.length})
            </summary>
            <ClassList schedules={past} />
          </details>
        ) : null}
      </section>
    </div>
  );
}

function ClassList({ schedules }: { schedules: ClassSchedule[] }) {
  if (schedules.length === 0) return null;
  return (
    <ul className="flex flex-col gap-3">
      {schedules.map((schedule) => (
        <li key={schedule.id} className="rounded-xl border border-line bg-surface p-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="font-semibold break-words">
                {schedule.courseName}
                {schedule.courseCode ? (
                  <span className="ml-2 text-sm font-normal text-muted">{schedule.courseCode}</span>
                ) : null}
              </p>
              <p className="text-sm text-muted">
                {schedule.slots
                  .map(
                    (slot) =>
                      `${DAY_SHORT_NAMES[slot.dayOfWeek]} ${slot.startTime}–${slot.endTime}`,
                  )
                  .join(", ")}
              </p>
              <p className="text-sm text-muted">
                {formatDate(schedule.startDate)} – {formatDate(schedule.endDate)}
                {schedule.venue ? ` · ${schedule.venue}` : ""}
              </p>
            </div>
            <div className="flex gap-1">
              <Link
                href={`/timetable/${schedule.id}/edit`}
                aria-label={`Edit ${schedule.courseName}`}
                className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold text-primary hover:underline"
              >
                Edit
              </Link>
              <Link
                href={`/timetable/new?from=${schedule.id}`}
                aria-label={`Duplicate ${schedule.courseName}`}
                className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold text-primary hover:underline"
              >
                Duplicate
              </Link>
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

function Flash({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p
      role="status"
      className="rounded-lg border border-primary/30 bg-primary/10 px-3 py-2 text-sm text-primary"
    >
      {message}
    </p>
  );
}
