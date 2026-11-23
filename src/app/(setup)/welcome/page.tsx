import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { FormField } from "@/components/forms/form-field";
import { db } from "@/db";
import { requireUser } from "@/server/auth/session";
import { lastSavedClassDefaults } from "@/server/classes/class-service";
import { PageSkeleton } from "../../(app)/signed-in";
import { StepHeader } from "./step-header";

export const metadata: Metadata = { title: "Welcome" };

/** Step 1: term dates, pre-filled into every class added in step 2. */
export default function TermDatesStep() {
  return (
    <>
      <StepHeader
        step={1}
        title="When does your semester run?"
        description="Your classes repeat every week between these dates. You only enter them once."
      />
      <Suspense fallback={<PageSkeleton />}>
        <TermDatesForm />
      </Suspense>
    </>
  );
}

async function TermDatesForm() {
  const user = await requireUser();
  const last = await lastSavedClassDefaults(db, user.id);

  return (
    // A plain GET form: the dates travel to step 2 in the URL.
    <form action="/welcome/classes" className="flex flex-col gap-5">
      <div className="grid grid-cols-2 gap-3">
        <FormField
          label="First day of classes"
          name="start"
          type="date"
          required
          defaultValue={last?.startDate}
        />
        <FormField
          label="Last day of classes"
          name="end"
          type="date"
          required
          defaultValue={last?.endDate}
        />
      </div>
      <div className="flex flex-col gap-3 sm:flex-row">
        <button
          type="submit"
          className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90 focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:outline-none"
        >
          Continue
        </button>
        <Link
          href="/welcome/classes"
          className="inline-flex min-h-11 items-center justify-center rounded-lg px-4 text-sm font-semibold text-muted hover:text-foreground hover:underline"
        >
          Skip this step
        </Link>
      </div>
    </form>
  );
}
