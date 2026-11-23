import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/page-header";
import { db } from "@/db";
import type { ClassFormValues } from "@/lib/validation/class-schedule";
import { requireUser } from "@/server/auth/session";
import { getSchedule, lastSavedClassDefaults } from "@/server/classes/class-service";
import { listCourses } from "@/server/courses/course-service";
import { PageSkeleton } from "../../signed-in";
import { ClassForm } from "@/components/classes/class-form";
import { scheduleToFormValues } from "../form-values";

export const metadata: Metadata = { title: "Add class" };

export default function NewClassPage({ searchParams }: PageProps<"/timetable/new">) {
  return (
    <>
      <PageHeader title="Add class" description="Enter a course once with all its weekly times." />
      <Suspense fallback={<PageSkeleton />}>
        <NewClassContent searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function NewClassContent({
  searchParams,
}: {
  searchParams: PageProps<"/timetable/new">["searchParams"];
}) {
  const user = await requireUser();
  const params = await searchParams;
  const from = typeof params.from === "string" ? params.from : null;
  const added = typeof params.added === "string" ? params.added : null;

  const [courses, source, defaults] = await Promise.all([
    listCourses(db, user.id),
    from ? getSchedule(db, user.id, from) : null,
    lastSavedClassDefaults(db, user.id),
  ]);

  // Duplicate copies everything; otherwise the term dates (and, during rapid
  // entry with "Save & add another", the venue) carry over from the last class.
  const initialValues: ClassFormValues = source
    ? scheduleToFormValues(source)
    : {
        courseName: "",
        courseCode: "",
        venue: added ? (defaults?.venue ?? "") : "",
        startDate: defaults?.startDate ?? "",
        endDate: defaults?.endDate ?? "",
        slots: [],
      };

  return (
    <div className="flex max-w-2xl flex-col gap-4">
      {added ? (
        <p
          role="status"
          className="rounded-lg border border-primary/30 bg-primary/10 px-3 py-2 text-sm text-primary"
        >
          {added} saved. Add your next class.
        </p>
      ) : null}
      {source ? (
        <p className="text-sm text-muted">
          Copied from {source.courseName}. Change what&apos;s different and save.
        </p>
      ) : null}
      <div className="rounded-xl border border-line bg-surface p-4 sm:p-6">
        <ClassForm
          // A new key per visit resets the form after "Save & add another".
          key={`${typeof params.n === "string" ? params.n : ""}-${from ?? ""}`}
          scheduleId={null}
          initialValues={initialValues}
          courses={courses}
          allowAddAnother
        />
      </div>
    </div>
  );
}
