import type { Metadata } from "next";
import { Suspense } from "react";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { PageSkeleton, SignedIn } from "../signed-in";

export const metadata: Metadata = { title: "Tasks" };

export default function TasksPage() {
  return (
    <>
      <PageHeader title="Tasks" description="Assignments, tests, exams and projects." />
      <Suspense fallback={<PageSkeleton />}>
        <SignedIn>
          <EmptyState
            title="No tasks yet"
            message="Tasks you add will appear here, grouped by status."
          />
        </SignedIn>
      </Suspense>
    </>
  );
}
