import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PageHeader } from "@/components/page-header";
import { db } from "@/db";
import { requireUser } from "@/server/auth/session";
import { getSchedule } from "@/server/classes/class-service";
import { listCourses } from "@/server/courses/course-service";
import { PageSkeleton } from "../../../signed-in";
import { ClassForm } from "@/components/classes/class-form";
import { DeleteClassForm } from "../../delete-class-form";
import { scheduleToFormValues } from "../../form-values";

export const metadata: Metadata = { title: "Edit class" };

export default function EditClassPage({ params }: PageProps<"/timetable/[id]/edit">) {
  return (
    <>
      <PageHeader title="Edit class" />
      <Suspense fallback={<PageSkeleton />}>
        <EditClassContent params={params} />
      </Suspense>
    </>
  );
}

async function EditClassContent({
  params,
}: {
  params: PageProps<"/timetable/[id]/edit">["params"];
}) {
  const user = await requireUser();
  const { id } = await params;
  const [schedule, courses] = await Promise.all([
    getSchedule(db, user.id, id),
    listCourses(db, user.id),
  ]);
  if (!schedule) notFound();

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <div className="rounded-xl border border-line bg-surface p-4 sm:p-6">
        <p className="mb-4 text-sm text-muted">
          Renaming the course or changing its code updates it everywhere it&apos;s used. To move
          this class to another course, pick that course&apos;s name.
        </p>
        <ClassForm
          scheduleId={schedule.id}
          initialValues={scheduleToFormValues(schedule)}
          courses={courses}
        />
      </div>

      <div className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-line bg-surface p-4 sm:p-6">
        <Link
          href={`/timetable/new?from=${schedule.id}`}
          className="inline-flex min-h-11 items-center justify-center rounded-lg border border-line px-4 text-sm font-semibold hover:bg-line/50"
        >
          Duplicate class
        </Link>
        <DeleteClassForm scheduleId={schedule.id} courseName={schedule.courseName} />
      </div>
    </div>
  );
}
