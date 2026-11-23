import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/page-header";
import { db } from "@/db";
import {
  buildCalendarDays,
  datesBetween,
  parseCalendarParams,
  stepDate,
  viewRange,
  type CalendarView,
} from "@/lib/calendar";
import { addDays, utcToZonedTime, zonedTimeToUtc } from "@/lib/dates";
import { requireUser } from "@/server/auth/session";
import { listSchedules } from "@/server/classes/class-service";
import { listTasksDueBetween } from "@/server/tasks/task-service";
import { PageSkeleton } from "../signed-in";
import { CalendarToolbar, DayView, MonthView, WeekView } from "./calendar-views";

export const metadata: Metadata = { title: "Calendar" };

export default function CalendarPage({ searchParams }: PageProps<"/calendar">) {
  return (
    <>
      <PageHeader title="Calendar" description="Classes, deadlines, tests and exams." />
      <Suspense fallback={<PageSkeleton />}>
        <CalendarContent searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function CalendarContent({
  searchParams,
}: {
  searchParams: PageProps<"/calendar">["searchParams"];
}) {
  const user = await requireUser();
  const now = new Date();
  const tz = user.timezone;
  const today = utcToZonedTime(now, tz).date;
  const { view, date } = parseCalendarParams(await searchParams, today);

  // Automatic mode (no view chosen): day agenda on phones, week on larger
  // screens (scope Feature 4). The day view loads its whole week for the strip.
  const range = viewRange(view === "month" ? "month" : "week", date);
  const [schedules, tasks] = await Promise.all([
    listSchedules(db, user.id),
    listTasksDueBetween(
      db,
      user.id,
      zonedTimeToUtc(range.start, "00:00", tz),
      zonedTimeToUtc(addDays(range.end, 1), "00:00", tz),
    ),
  ]);
  const days = buildCalendarDays(datesBetween(range.start, range.end), schedules, tasks, tz, now);

  const toolbar = (shown: CalendarView) => (
    <CalendarToolbar
      view={shown}
      explicitView={view}
      date={date}
      today={today}
      previous={stepDate(shown, date, -1)}
      next={stepDate(shown, date, 1)}
    />
  );

  if (view === null) {
    return (
      <>
        <div className="flex flex-col gap-4 md:hidden">
          {toolbar("day")}
          <DayView days={days} date={date} today={today} explicitView={null} />
        </div>
        <div className="hidden flex-col gap-4 md:flex">
          {toolbar("week")}
          <WeekView days={days} today={today} />
        </div>
      </>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {toolbar(view)}
      {view === "day" ? (
        <DayView days={days} date={date} today={today} explicitView="day" />
      ) : view === "week" ? (
        <WeekView days={days} today={today} />
      ) : (
        <MonthView days={days} month={date} today={today} />
      )}
    </div>
  );
}
