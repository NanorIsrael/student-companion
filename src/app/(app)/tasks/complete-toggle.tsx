"use client";

import { useOptimistic, useTransition } from "react";
import { setTaskCompletedAction } from "@/server/tasks/actions";

/**
 * Round checkbox-style button that marks a task done or reopens it. Updates
 * optimistically; the server action then refreshes the page. It's a form, so it
 * also works before JavaScript has loaded.
 */
export function CompleteToggle({
  taskId,
  title,
  completed,
  variant = "icon",
}: {
  taskId: string;
  title: string;
  completed: boolean;
  variant?: "icon" | "button";
}) {
  const [optimisticCompleted, setOptimisticCompleted] = useOptimistic(completed);
  const [, startTransition] = useTransition();
  const next = !optimisticCompleted;
  const action = setTaskCompletedAction.bind(null, taskId, next);

  const label = optimisticCompleted ? `Reopen “${title}”` : `Mark “${title}” as done`;

  return (
    <form
      action={action}
      onSubmit={(event) => {
        event.preventDefault();
        startTransition(async () => {
          setOptimisticCompleted(next);
          await action();
        });
      }}
    >
      {variant === "icon" ? (
        <button
          type="submit"
          aria-label={label}
          aria-pressed={optimisticCompleted}
          className="flex size-11 shrink-0 items-center justify-center rounded-full focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
        >
          <span
            className={`flex size-6 items-center justify-center rounded-full border-2 ${
              optimisticCompleted
                ? "border-primary bg-primary text-primary-foreground"
                : "border-muted hover:border-primary"
            }`}
          >
            {optimisticCompleted ? (
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden>
                <path
                  d="M5 12l5 5L20 7"
                  stroke="currentColor"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            ) : null}
          </span>
        </button>
      ) : (
        <button
          type="submit"
          className={`inline-flex min-h-11 items-center justify-center rounded-lg px-4 text-sm font-semibold focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:outline-none ${
            optimisticCompleted
              ? "border border-line bg-surface hover:bg-line/50"
              : "bg-primary text-primary-foreground hover:opacity-90"
          }`}
        >
          {optimisticCompleted ? "Reopen task" : "Mark as done"}
        </button>
      )}
    </form>
  );
}
