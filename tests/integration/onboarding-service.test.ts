import { describe, expect, it } from "vitest";
import {
  completeOnboarding,
  dismissChecklist,
  getOnboardingState,
  setDefaultReminder,
} from "@/server/onboarding/onboarding-service";
import { createUser, withRollback } from "./db";

describe("onboarding state", () => {
  it("records setup completion, the default reminder and checklist dismissal", () =>
    withRollback(async ({ db }) => {
      const user = await createUser(db);
      expect(await getOnboardingState(db, user.id)).toEqual({
        setupCompleted: false,
        checklistDismissed: false,
        defaultReminderOffsetMinutes: null,
      });

      await completeOnboarding(db, user.id, new Date("2027-01-01T00:00:00Z"));
      await completeOnboarding(db, user.id); // idempotent: keeps the first time
      await setDefaultReminder(db, user.id, 60);
      await dismissChecklist(db, user.id);

      expect(await getOnboardingState(db, user.id)).toEqual({
        setupCompleted: true,
        checklistDismissed: true,
        defaultReminderOffsetMinutes: 60,
      });
    }));
});
