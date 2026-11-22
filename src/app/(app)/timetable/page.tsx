import type { Metadata } from "next";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";

export const metadata: Metadata = { title: "Timetable" };

export default function TimetablePage() {
  return (
    <>
      <PageHeader title="Timetable" description="Your weekly class schedule." />
      <EmptyState
        title="No classes yet"
        message="Classes you add will appear in your weekly timetable."
      />
    </>
  );
}
