import type { Metadata } from "next";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";

export const metadata: Metadata = { title: "Tasks" };

export default function TasksPage() {
  return (
    <>
      <PageHeader title="Tasks" description="Assignments, tests, exams and projects." />
      <EmptyState
        title="No tasks yet"
        message="Tasks you add will appear here, grouped by status."
      />
    </>
  );
}
