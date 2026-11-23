import { describe, expect, it } from "vitest";
import {
  addMonths,
  buildCalendarDays,
  datesBetween,
  parseCalendarParams,
  startOfWeek,
  stepDate,
  viewRange,
  type CalendarTask,
} from "@/lib/calendar";
import type { ScheduleLike } from "@/lib/timetable";

describe("calendar ranges and navigation", () => {
  it("starts weeks on Monday", () => {
    expect(startOfWeek("2027-01-14")).toBe("2027-01-11"); // Thursday → Monday
    expect(startOfWeek("2027-01-17")).toBe("2027-01-11"); // Sunday → Monday
    expect(startOfWeek("2027-01-11")).toBe("2027-01-11");
  });

  it("adds months, clamping to the month's last day", () => {
    expect(addMonths("2027-01-31", 1)).toBe("2027-02-28");
    expect(addMonths("2028-01-31", 1)).toBe("2028-02-29");
    expect(addMonths("2027-01-15", -1)).toBe("2026-12-15");
    expect(addMonths("2027-12-10", 1)).toBe("2028-01-10");
  });

  it("covers whole weeks in month view", () => {
    // March 2027 starts on a Monday and ends on a Wednesday.
    expect(viewRange("month", "2027-03-17")).toEqual({ start: "2027-03-01", end: "2027-04-04" });
    expect(datesBetween("2027-03-01", "2027-04-04")).toHaveLength(35);
    expect(viewRange("week", "2027-03-17")).toEqual({ start: "2027-03-15", end: "2027-03-21" });
    expect(viewRange("day", "2027-03-17")).toEqual({ start: "2027-03-17", end: "2027-03-17" });
  });

  it("steps by a day, a week or a month", () => {
    expect(stepDate("day", "2027-03-01", -1)).toBe("2027-02-28");
    expect(stepDate("week", "2027-03-01", 1)).toBe("2027-03-08");
    expect(stepDate("month", "2027-03-31", 1)).toBe("2027-04-30");
  });

  it("ignores unknown views and invalid dates in the URL", () => {
    expect(parseCalendarParams({ view: "year", date: "2027-02-30" }, "2027-03-01")).toEqual({
      view: null,
      date: "2027-03-01",
    });
    expect(parseCalendarParams({ view: "month", date: "2027-05-09" }, "2027-03-01")).toEqual({
      view: "month",
      date: "2027-05-09",
    });
  });
});

describe("buildCalendarDays", () => {
  const schedules: ScheduleLike[] = [
    {
      id: "ds",
      courseName: "Data Structures",
      courseCode: null,
      venue: "LT 1",
      startDate: "2027-03-01",
      endDate: "2027-05-28",
      slots: [{ dayOfWeek: 0, startTime: "10:00", endTime: "12:00" }],
    },
    {
      id: "stats",
      courseName: "Statistics",
      courseCode: null,
      venue: null,
      startDate: "2027-03-01",
      endDate: "2027-05-28",
      slots: [
        { dayOfWeek: 0, startTime: "11:00", endTime: "12:30" },
        { dayOfWeek: 0, startTime: "15:00", endTime: "16:00" },
      ],
    },
  ];
  const task = (overrides: Partial<CalendarTask>): CalendarTask => ({
    id: "t",
    title: "Task",
    type: "assignment",
    status: "pending",
    dueAt: new Date("2027-03-01T13:00:00Z"),
    courseName: null,
    ...overrides,
  });
  const now = new Date("2027-03-01T14:00:00Z");

  it("merges classes and tasks in time order and groups clashing classes", () => {
    const [monday, tuesday] = buildCalendarDays(
      ["2027-03-01", "2027-03-02"],
      schedules,
      [
        task({ id: "essay", title: "Essay", dueAt: new Date("2027-03-01T13:00:00Z") }),
        task({ id: "quiz", type: "test", dueAt: new Date("2027-03-02T09:00:00Z") }),
      ],
      "UTC",
      now,
    );

    expect(
      monday.rows.map((row) =>
        row.kind === "task" ? `task ${row.task.title}` : `classes ${row.classes.length}`,
      ),
    ).toEqual(["classes 2", "task Essay", "classes 1"]);
    expect(monday).toMatchObject({ taskCount: 1, classCount: 3 });
    expect(monday.rows[1]).toMatchObject({ task: { overdue: true, time: "13:00" } });
    expect(tuesday.rows).toEqual([expect.objectContaining({ kind: "task", time: "09:00" })]);
  });

  it("places tasks on the day they fall in the user's time zone", () => {
    const days = buildCalendarDays(
      ["2027-03-01", "2027-03-02"],
      [],
      [task({ dueAt: new Date("2027-03-01T23:30:00Z") })],
      "Asia/Tokyo",
      now,
    );
    expect(days.map((day) => day.taskCount)).toEqual([0, 1]);
    expect(days[1].rows[0]).toMatchObject({ time: "08:30" });
  });
});
