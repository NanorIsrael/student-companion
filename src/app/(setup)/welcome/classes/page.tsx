import type { Metadata } from "next";
import { Suspense } from "react";
import { ClassForm } from "@/components/classes/class-form";
import { WeeklyTimetable } from "@/components/classes/weekly-timetable";
import { db } from "@/db";
import { dayOfWeek, isIsoDate, utcToZonedTime } from "@/lib/dates";
import { splitByTerm } from "@/lib/timetable";
import { requireUser } from "@/server/auth/session";
import { lastSavedClassDefaults, listSchedules } from "@/server/classes/class-service";
import { listCourses } from "@/server/courses/course-service";
import { PageSkeleton } from "../../../(app)/signed-in";
import { StepHeader } from "../step-header";

export const metadata: Metadata = { title: "Add your classes" };

/** Step 2: rapid class entry with a live mini-timetable. */
export default function ClassesStep({ searchParams }: PageProps<"/welcome/classes">) {
  return (
    <>
      <StepHeader
        step={2}
        title="Add your classes"
        description="One entry per course, with all its weekly times. Use “Save & add another” to keep going."
      />
      <Suspense fallback={<PageSkeleton />}>
        <ClassesContent searchParams={searchParams} />
      </Suspense>
    </>
  );
}

function param(value: string | string[] | undefined) {
  return typeof value === "string" ? value : null;
}

async function ClassesContent({
  searchParams,
}: {
  searchParams: PageProps<"/welcome/classes">["searchParams"];
}) {
  const user = await requireUser();
  const params = await searchParams;
  const [courses, schedules, last] = await Promise.all([
    listCourses(db, user.id),
    listSchedules(db, user.id),
    lastSavedClassDefaults(db, user.id),
  ]);

  const start = param(params.start);
  const end = param(params.end);
  const termFromStep1 =
    start && end && isIsoDate(start) && isIsoDate(end) && end >= start ? { start, end } : null;
  const added = param(params.added);
  const today = utcToZonedTime(new Date(), user.timezone).date;
  const { current } = splitByTerm(schedules, today);

  return (
    <div className="flex flex-col gap-6">
      {added ? (
        <p
          role="status"
          className="rounded-lg border border-primary/30 bg-primary/10 px-3 py-2 text-sm text-primary"
        >
          {added} saved. Add your next class, or continue.
        </p>
      ) : null}

      <div className="rounded-xl border border-line bg-surface p-4 sm:p-6">
        <ClassForm
          key={`${param(params.n) ?? ""}`}
          scheduleId={null}
          courses={courses}
          allowAddAnother
          setup
          initialValues={{
            courseName: "",
            courseCode: "",
            // The venue carries over between entries during rapid entry.
            venue: added ? (last?.venue ?? "") : "",
            startDate: termFromStep1?.start ?? last?.startDate ?? "",
            endDate: termFromStep1?.end ?? last?.endDate ?? "",
            slots: [],
          }}
        />
      </div>

      {current.length > 0 ? (
        <section aria-labelledby="added-heading">
          <h2 id="added-heading" className="mb-3 text-base font-semibold">
            Your timetable so far ({current.length} {current.length === 1 ? "class" : "classes"})
          </h2>
          <WeeklyTimetable schedules={current} today={today} todayWeekday={dayOfWeek(today)} />
        </section>
      ) : null}
    </div>
  );
}
