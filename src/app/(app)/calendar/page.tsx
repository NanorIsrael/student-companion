import type { Metadata } from "next";
import { Suspense } from "react";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { PageSkeleton, SignedIn } from "../signed-in";

export const metadata: Metadata = { title: "Calendar" };

export default function CalendarPage() {
  return (
    <>
      <PageHeader title="Calendar" description="Classes and deadlines by day, week and month." />
      <Suspense fallback={<PageSkeleton />}>
        <SignedIn>
          <EmptyState
            title="Nothing scheduled"
            message="Your classes and deadlines will appear on the calendar."
          />
        </SignedIn>
      </Suspense>
    </>
  );
}
