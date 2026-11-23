import Link from "next/link";
import { dismissChecklistAction } from "@/server/onboarding/actions";
import type { ChecklistItem } from "@/server/onboarding/onboarding-service";

const DESCRIPTIONS: Record<ChecklistItem["key"], string> = {
  classes: "Enter each course once; it repeats every week.",
  task: "Just a title and a due date.",
  reminder: "Get an email before every deadline.",
};

/**
 * Onboarding checklist (scope §5.1): shown until every item is done or the
 * student dismisses it.
 */
export function OnboardingChecklist({
  items,
  setupCompleted,
}: {
  items: ChecklistItem[];
  setupCompleted: boolean;
}) {
  const done = items.filter((item) => item.done).length;

  return (
    <section
      aria-labelledby="checklist-heading"
      className="rounded-xl border border-primary/30 bg-surface p-4 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 id="checklist-heading" className="text-lg font-semibold">
            Get started
          </h2>
          <p className="mt-1 text-sm text-muted">
            {done} of {items.length} done
          </p>
        </div>
        <form action={dismissChecklistAction}>
          <button
            type="submit"
            className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold text-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
          >
            Dismiss
          </button>
        </form>
      </div>

      <ol className="mt-4 flex flex-col gap-2">
        {items.map((item) => (
          <li key={item.key}>
            {item.done ? (
              <div className="flex items-start gap-3 rounded-lg border border-line p-3 text-muted">
                <CheckIcon />
                <span>
                  <span className="block font-medium line-through">{item.label}</span>
                  <span className="sr-only"> (done)</span>
                </span>
              </div>
            ) : (
              <Link
                href={item.href}
                className="flex items-start gap-3 rounded-lg border border-line p-3 hover:border-primary focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
              >
                <span
                  aria-hidden
                  className="mt-0.5 size-6 shrink-0 rounded-full border-2 border-muted"
                />
                <span>
                  <span className="block font-medium">{item.label}</span>
                  <span className="block text-sm text-muted">{DESCRIPTIONS[item.key]}</span>
                </span>
              </Link>
            )}
          </li>
        ))}
      </ol>

      {setupCompleted ? null : (
        <Link
          href="/welcome"
          className="mt-4 inline-flex min-h-11 items-center text-sm font-semibold text-primary hover:underline"
        >
          Use the guided setup →
        </Link>
      )}
    </section>
  );
}

function CheckIcon() {
  return (
    <span
      aria-hidden
      className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground"
    >
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
        <path
          d="M5 12l5 5L20 7"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}
