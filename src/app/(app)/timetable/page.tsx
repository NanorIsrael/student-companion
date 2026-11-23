import type { Metadata } from "next";
import { Suspense } from "react";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { PageSkeleton, SignedIn } from "../signed-in";

export const metadata: Metadata = { title: "Timetable" };

export default function TimetablePage() {
  return (
    <>
      <PageHeader title="Timetable" description="Your weekly class schedule." />
      <Suspense fallback={<PageSkeleton />}>
        <SignedIn>
          <EmptyState
            title="No classes yet"
            message="Classes you add will appear in your weekly timetable."
          />
        </SignedIn>
      </Suspense>
    </>
  );
}
