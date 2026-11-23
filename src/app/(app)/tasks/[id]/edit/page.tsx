import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PageHeader } from "@/components/page-header";
import { db } from "@/db";
import { requireUser } from "@/server/auth/session";
import { listCourses } from "@/server/courses/course-service";
import { getTask } from "@/server/tasks/task-service";
import { PageSkeleton } from "../../../signed-in";
import { taskToFormValues } from "../../form-values";
import { TaskForm } from "../../task-form";

export const metadata: Metadata = { title: "Edit task" };

export default function EditTaskPage({ params }: PageProps<"/tasks/[id]/edit">) {
  return (
    <>
      <PageHeader title="Edit task" />
      <Suspense fallback={<PageSkeleton />}>
        <EditTaskContent params={params} />
      </Suspense>
    </>
  );
}

async function EditTaskContent({ params }: { params: PageProps<"/tasks/[id]/edit">["params"] }) {
  const user = await requireUser();
  const { id } = await params;
  const [task, courses] = await Promise.all([getTask(db, user.id, id), listCourses(db, user.id)]);
  if (!task) notFound();

  return (
    <div className="max-w-2xl rounded-xl border border-line bg-surface p-4 sm:p-6">
      <TaskForm
        taskId={task.id}
        initialValues={taskToFormValues(task, user.timezone, new Date())}
        courses={courses}
        cancelHref={`/tasks/${task.id}`}
      />
    </div>
  );
}
