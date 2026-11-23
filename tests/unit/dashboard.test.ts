import { describe, expect, it } from "vitest";
import { classesForDashboard, partitionTasks } from "@/lib/dashboard";
import type { ScheduleLike } from "@/lib/timetable";

describe("partitionTasks", () => {
  // Monday 1 March 2027, 10:00 in Lagos (09:00 UTC).
  const now = new Date("2027-03-01T09:00:00Z");
  const task = (title: string, dueAt: string, status = "pending") => ({
    title,
    status,
    dueAt: new Date(dueAt),
  });

  it("orders attention: overdue, due today, then the next 7 days", () => {
    const result = partitionTasks(
      [
        task("Yesterday", "2027-02-28T16:00:00Z"),
        task("Earlier today", "2027-03-01T08:00:00Z"),
        task("Tonight", "2027-03-01T21:00:00Z"),
        task("Late tonight (still today in Lagos)", "2027-03-01T22:30:00Z"),
        task("In 7 days", "2027-03-08T10:00:00Z"),
        task("In 8 days", "2027-03-09T10:00:00Z"),
        task("Done", "2027-03-02T10:00:00Z", "completed"),
      ],
      now,
      "Africa/Lagos",
    );
    expect(result.overdue.map((t) => t.title)).toEqual(["Yesterday", "Earlier today"]);
    expect(result.today.map((t) => t.title)).toEqual([
      "Tonight",
      "Late tonight (still today in Lagos)",
    ]);
    expect(result.upcoming.map((t) => t.title)).toEqual(["In 7 days"]);
  });
});

describe("classesForDashboard", () => {
  const schedules: ScheduleLike[] = [
    {
      id: "ds",
      courseName: "Data Structures",
      courseCode: null,
      venue: "LT 1",
      startDate: "2027-03-01",
      endDate: "2027-05-28",
      slots: [
        { dayOfWeek: 0, startTime: "08:00", endTime: "09:00" },
        { dayOfWeek: 0, startTime: "10:00", endTime: "12:00" },
        { dayOfWeek: 0, startTime: "14:00", endTime: "15:00" },
        { dayOfWeek: 2, startTime: "09:00", endTime: "10:00" },
      ],
    },
  ];

  it("shows today's remaining classes, marking the one in progress", () => {
    const result = classesForDashboard(schedules, { date: "2027-03-01", time: "11:00" });
    expect(result.heading).toBe("today");
    expect(result.classes.map((c) => [c.startTime, c.ongoing])).toEqual([
      ["10:00", true],
      ["14:00", false],
    ]);
  });

  it("falls back to the next class when none remain today", () => {
    const result = classesForDashboard(schedules, { date: "2027-03-01", time: "15:00" });
    expect(result).toMatchObject({
      heading: "next",
      classes: [{ date: "2027-03-03", startTime: "09:00", ongoing: false }],
    });
    expect(classesForDashboard([], { date: "2027-03-01", time: "15:00" })).toEqual({
      heading: "next",
      classes: [],
    });
  });
});
