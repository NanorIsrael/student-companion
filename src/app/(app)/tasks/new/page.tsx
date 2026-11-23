import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/page-header";
import { db } from "@/db";
import { getProfile } from "@/server/account/account-service";
import { requireUser } from "@/server/auth/session";
import { listCourses } from "@/server/courses/course-service";
import { PageSkeleton } from "../../signed-in";
import { newTaskFormValues } from "../form-values";
import { TaskForm } from "../task-form";

export const metadata: Metadata = { title: "Add task" };

export default function NewTaskPage() {
  return (
    <>
      <PageHeader title="Add task" description="A title and due date are all you need." />
      <Suspense fallback={<PageSkeleton />}>
        <NewTaskContent />
      </Suspense>
    </>
  );
}

async function NewTaskContent() {
  const user = await requireUser();
  const [profile, courses] = await Promise.all([getProfile(db, user.id), listCourses(db, user.id)]);

  return (
    <div className="max-w-2xl rounded-xl border border-line bg-surface p-4 sm:p-6">
      <TaskForm
        taskId={null}
        initialValues={newTaskFormValues(profile?.defaultReminderOffsetMinutes ?? null)}
        courses={courses}
        cancelHref="/tasks"
      />
    </div>
  );
}
