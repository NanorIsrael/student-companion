import type { Metadata } from "next";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";

export const metadata: Metadata = { title: "Dashboard" };

export default function DashboardPage() {
  return (
    <>
      <PageHeader title="Dashboard" description="What needs your attention today." />
      <EmptyState
        title="Nothing here yet"
        message="Your upcoming classes and deadlines will appear here."
      />
    </>
  );
}
