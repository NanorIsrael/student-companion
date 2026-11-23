import type { Metadata } from "next";
import { Suspense } from "react";
import { db } from "@/db";
import { requireUser } from "@/server/auth/session";
import { getOnboardingState } from "@/server/onboarding/onboarding-service";
import { PageSkeleton } from "../../../(app)/signed-in";
import { StepHeader } from "../step-header";
import { DeadlineForm } from "./deadline-form";

export const metadata: Metadata = { title: "Your next deadline" };

/** Step 3: quick-add the next deadline and, optionally, a default reminder. */
export default function DeadlineStep() {
  return (
    <>
      <StepHeader
        step={3}
        title="What's due next?"
        description="Add your next assignment, test or exam. Both fields below are optional."
      />
      <Suspense fallback={<PageSkeleton />}>
        <DeadlineContent />
      </Suspense>
    </>
  );
}

async function DeadlineContent() {
  const user = await requireUser();
  const state = await getOnboardingState(db, user.id);
  return <DeadlineForm currentDefaultReminder={state.defaultReminderOffsetMinutes} />;
}
