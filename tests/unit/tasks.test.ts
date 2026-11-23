import { describe, expect, it } from "vitest";
import { formatInstant, utcToZonedTime, zonedTimeToUtc } from "@/lib/dates";
import { dueStatusLabel, isOverdue } from "@/lib/task-display";
import { readTaskForm, resolveTaskTimes, taskSchema } from "@/lib/validation/task";

describe("time zone conversion", () => {
  it("converts wall-clock times to UTC", () => {
    expect(zonedTimeToUtc("2027-03-01", "17:00", "Africa/Accra").toISOString()).toBe(
      "2027-03-01T17:00:00.000Z",
    );
    expect(zonedTimeToUtc("2027-03-01", "17:00", "Africa/Lagos").toISOString()).toBe(
      "2027-03-01T16:00:00.000Z",
    );
    expect(zonedTimeToUtc("2027-01-15", "09:30", "Asia/Kolkata").toISOString()).toBe(
      "2027-01-15T04:00:00.000Z",
    );
  });

  it("uses the offset in force on that date (DST)", () => {
    // London: GMT in January, BST (UTC+1) in July.
    expect(zonedTimeToUtc("2027-01-10", "12:00", "Europe/London").toISOString()).toBe(
      "2027-01-10T12:00:00.000Z",
    );
    expect(zonedTimeToUtc("2027-07-10", "12:00", "Europe/London").toISOString()).toBe(
      "2027-07-10T11:00:00.000Z",
    );
  });

  it("resolves a time skipped by the spring-forward change to the time after it", () => {
    // New York skips 02:00–03:00 on 14 March 2027.
    const instant = zonedTimeToUtc("2027-03-14", "02:30", "America/New_York");
    expect(utcToZonedTime(instant, "America/New_York")).toEqual({
      date: "2027-03-14",
      time: "03:30",
    });
  });

  it("round-trips and formats in the user's zone", () => {
    const instant = zonedTimeToUtc("2027-03-12", "17:00", "Europe/Berlin");
    expect(utcToZonedTime(instant, "Europe/Berlin")).toEqual({ date: "2027-03-12", time: "17:00" });
    expect(formatInstant(instant, "Europe/Berlin")).toBe("Fri, 12 Mar 2027, 17:00");
  });
});

describe("taskSchema", () => {
  function form(entries: [string, string][]) {
    const data = new FormData();
    for (const [key, value] of entries) data.append(key, value);
    return readTaskForm(data);
  }

  it("accepts a quick add with only a title and due date", () => {
    expect(
      taskSchema.parse(
        form([
          ["title", " Essay "],
          ["dueDate", "2027-03-01"],
        ]),
      ),
    ).toEqual({
      title: "Essay",
      description: null,
      type: "assignment",
      priority: "medium",
      courseId: null,
      dueDate: "2027-03-01",
      dueTime: "23:59",
      reminders: [],
    });
  });

  it("rejects a missing title or due date, a bad course id and too many reminders", () => {
    const reminder = { option: "60", at: "", fromDefault: "" };
    const result = taskSchema.safeParse({
      ...form([]),
      courseId: "not-a-uuid",
      reminders: [reminder, reminder, reminder, reminder],
    });
    expect(result.error?.issues.map((issue) => issue.path.join(".")).sort()).toEqual([
      "courseId",
      "dueDate",
      "reminders",
      "title",
    ]);
  });

  it("requires a date and time for custom reminders", () => {
    const result = taskSchema.safeParse({
      ...form([
        ["title", "Exam"],
        ["dueDate", "2027-03-01"],
      ]),
      reminders: [{ option: "custom", at: "", fromDefault: "" }],
    });
    expect(result.error?.issues.map((issue) => issue.path.join("."))).toEqual(["reminders.0.at"]);
  });
});

describe("resolveTaskTimes", () => {
  const now = new Date("2027-02-27T12:00:00Z");
  const base = taskSchema.parse({
    title: "Exam",
    description: "",
    type: "examination",
    priority: "high",
    courseId: "",
    dueDate: "2027-03-01",
    dueTime: "09:00",
    reminders: [],
  });
  const withReminders = (reminders: { option: string; at: string; fromDefault: boolean }[]) => ({
    ...base,
    reminders,
  });

  it("computes the due time and preset/custom reminders in the user's zone", () => {
    const result = resolveTaskTimes(
      withReminders([
        { option: "1440", at: "", fromDefault: false },
        { option: "custom", at: "2027-02-28T20:00", fromDefault: false },
      ]),
      "Africa/Lagos",
      now,
    );
    expect(result).toEqual({
      ok: true,
      data: expect.objectContaining({
        dueAt: new Date("2027-03-01T08:00:00Z"),
        reminders: [
          { remindAt: new Date("2027-02-28T08:00:00Z"), offsetMinutes: 1440 },
          { remindAt: new Date("2027-02-28T19:00:00Z"), offsetMinutes: null },
        ],
      }),
    });
  });

  it("rejects past reminders, reminders after the due time and duplicates", () => {
    const result = resolveTaskTimes(
      withReminders([
        { option: "10080", at: "", fromDefault: false }, // a week before: already passed
        { option: "custom", at: "2027-03-02T10:00", fromDefault: false }, // after due
        { option: "60", at: "", fromDefault: false },
      ]),
      "UTC",
      now,
    );
    expect(result).toEqual({
      ok: false,
      fieldErrors: {
        "reminders.0": "This reminder time has already passed.",
        "reminders.1": "Reminders must be before the due time.",
      },
    });

    const duplicate = resolveTaskTimes(
      withReminders([
        { option: "60", at: "", fromDefault: false },
        { option: "custom", at: "2027-03-01T08:00", fromDefault: false },
      ]),
      "UTC",
      now,
    );
    expect(duplicate).toMatchObject({
      ok: false,
      fieldErrors: { "reminders.1": "Another reminder is set for the same time." },
    });
  });

  it("silently drops a default reminder that can no longer be scheduled", () => {
    const result = resolveTaskTimes(
      withReminders([{ option: "10080", at: "", fromDefault: true }]),
      "UTC",
      now,
    );
    expect(result).toMatchObject({ ok: true, data: { reminders: [] } });
  });
});

describe("task display", () => {
  const now = new Date("2027-03-01T10:00:00Z");

  it("derives overdue from status and due time", () => {
    expect(isOverdue({ status: "pending", dueAt: new Date("2027-03-01T09:59:00Z") }, now)).toBe(
      true,
    );
    expect(isOverdue({ status: "completed", dueAt: new Date("2027-02-01T00:00:00Z") }, now)).toBe(
      false,
    );
  });

  it("labels due dates by calendar day in the user's zone", () => {
    const label = (iso: string, tz = "UTC") =>
      dueStatusLabel({ status: "pending", dueAt: new Date(iso) }, now, tz);
    expect(label("2027-03-01T23:00:00Z")).toBe("Due today");
    expect(label("2027-03-02T08:00:00Z")).toBe("Due tomorrow");
    expect(label("2027-03-05T08:00:00Z")).toBe("Due in 4 days");
    expect(label("2027-03-01T09:00:00Z")).toBe("Overdue");
    // 23:00 UTC is already tomorrow in Tokyo.
    expect(label("2027-03-01T23:00:00Z", "Asia/Tokyo")).toBe("Due tomorrow");
  });
});
