import { and, eq, isNull } from "drizzle-orm";
import { users } from "@/db/schema";
import type { DbExecutor } from "@/db/types";

/**
 * Onboarding state (PROJECT_SCOPE.md §5.1): the 3-step setup after sign-up
 * and the dashboard checklist shown until each item is done or dismissed.
 */

export type OnboardingState = {
  setupCompleted: boolean;
  checklistDismissed: boolean;
  defaultReminderOffsetMinutes: number | null;
};

export async function getOnboardingState(db: DbExecutor, userId: string): Promise<OnboardingState> {
  const [row] = await db
    .select({
      onboardingCompletedAt: users.onboardingCompletedAt,
      checklistDismissedAt: users.onboardingChecklistDismissedAt,
      defaultReminderOffsetMinutes: users.defaultReminderOffsetMinutes,
    })
    .from(users)
    .where(eq(users.id, userId));
  return {
    setupCompleted: row?.onboardingCompletedAt != null,
    checklistDismissed: row?.checklistDismissedAt != null,
    defaultReminderOffsetMinutes: row?.defaultReminderOffsetMinutes ?? null,
  };
}

/** Marks the setup finished or skipped (first time only). */
export async function completeOnboarding(db: DbExecutor, userId: string, now = new Date()) {
  await db
    .update(users)
    .set({ onboardingCompletedAt: now })
    .where(and(eq(users.id, userId), isNull(users.onboardingCompletedAt)));
}

export async function dismissChecklist(db: DbExecutor, userId: string, now = new Date()) {
  await db
    .update(users)
    .set({ onboardingChecklistDismissedAt: now })
    .where(and(eq(users.id, userId), isNull(users.onboardingChecklistDismissedAt)));
}

export async function setDefaultReminder(db: DbExecutor, userId: string, offsetMinutes: number) {
  await db
    .update(users)
    .set({ defaultReminderOffsetMinutes: offsetMinutes })
    .where(eq(users.id, userId));
}

export type ChecklistItem = {
  key: "classes" | "task" | "reminder";
  label: string;
  href: string;
  done: boolean;
};

/** The dashboard checklist; null when it should not be shown. */
export function onboardingChecklist(
  state: OnboardingState,
  progress: { hasClasses: boolean; hasTasks: boolean },
): ChecklistItem[] | null {
  const items: ChecklistItem[] = [
    {
      key: "classes",
      label: "Add your classes",
      href: "/timetable/new",
      done: progress.hasClasses,
    },
    { key: "task", label: "Add your first task", href: "/tasks/new", done: progress.hasTasks },
    {
      key: "reminder",
      label: "Set a default reminder",
      href: "/profile",
      done: state.defaultReminderOffsetMinutes !== null,
    },
  ];
  if (state.checklistDismissed || items.every((item) => item.done)) return null;
  return items;
}
