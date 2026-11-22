import type { Metadata } from "next";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";

export const metadata: Metadata = { title: "Calendar" };

export default function CalendarPage() {
  return (
    <>
      <PageHeader title="Calendar" description="Classes and deadlines by day, week and month." />
      <EmptyState
        title="Nothing scheduled"
        message="Your classes and deadlines will appear on the calendar."
      />
    </>
  );
}
