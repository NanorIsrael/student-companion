import { describe, expect, it } from "vitest";
import { onboardingChecklist } from "@/server/onboarding/onboarding-service";

describe("onboardingChecklist", () => {
  const state = {
    setupCompleted: true,
    checklistDismissed: false,
    defaultReminderOffsetMinutes: null,
  };

  it("lists the three items and ticks off what is done", () => {
    const items = onboardingChecklist(state, { hasClasses: true, hasTasks: false });
    expect(items?.map((item) => [item.key, item.done])).toEqual([
      ["classes", true],
      ["task", false],
      ["reminder", false],
    ]);
  });

  it("disappears once everything is done or it is dismissed", () => {
    expect(
      onboardingChecklist(
        { ...state, defaultReminderOffsetMinutes: 1440 },
        { hasClasses: true, hasTasks: true },
      ),
    ).toBeNull();
    expect(
      onboardingChecklist(
        { ...state, checklistDismissed: true },
        { hasClasses: false, hasTasks: false },
      ),
    ).toBeNull();
  });
});
