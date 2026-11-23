import type { Metadata } from "next";
import { Suspense } from "react";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { requireUser } from "@/server/auth/session";
import { PageSkeleton } from "../signed-in";

export const metadata: Metadata = { title: "Dashboard" };

export default function DashboardPage() {
  return (
    <>
      <PageHeader title="Dashboard" description="What needs your attention today." />
      <Suspense fallback={<PageSkeleton />}>
        <DashboardContent />
      </Suspense>
    </>
  );
}

async function DashboardContent() {
  const user = await requireUser();
  const firstName = user.name.split(" ")[0];

  return (
    <div className="space-y-4">
      <p className="text-lg">Hi {firstName}</p>
      <EmptyState
        title="Nothing here yet"
        message="Your upcoming classes and deadlines will appear here."
      />
    </div>
  );
}
