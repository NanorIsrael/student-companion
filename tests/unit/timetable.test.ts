import { describe, expect, it } from "vitest";
import { addDays, dayOfWeek, isIsoDate, isTime, nowInTimeZone } from "@/lib/dates";
import {
  findInternalOverlaps,
  findScheduleOverlaps,
  occurrencesOn,
  splitByTerm,
  timesOverlap,
  upcomingOccurrences,
  type ScheduleLike,
} from "@/lib/timetable";
import { classScheduleSchema, readClassForm } from "@/lib/validation/class-schedule";

const term = { startDate: "2027-01-11", endDate: "2027-04-30" };

function schedule(overrides: Partial<ScheduleLike> = {}): ScheduleLike {
  return {
    id: "a",
    courseName: "Data Structures",
    courseCode: "CSC 201",
    venue: "LT 1",
    ...term,
    slots: [{ dayOfWeek: 0, startTime: "10:00", endTime: "12:00" }],
    ...overrides,
  };
}

describe("dates", () => {
  it("validates calendar dates and 24-hour times", () => {
    expect(isIsoDate("2027-02-28")).toBe(true);
    expect(isIsoDate("2027-02-30")).toBe(false);
    expect(isIsoDate("11/01/2027")).toBe(false);
    expect(isTime("09:30")).toBe(true);
    expect(isTime("24:00")).toBe(false);
    expect(isTime("9:30")).toBe(false);
  });

  it("numbers weekdays from Monday = 0", () => {
    expect(dayOfWeek("2027-01-11")).toBe(0); // Monday
    expect(dayOfWeek("2027-01-17")).toBe(6); // Sunday
  });

  it("adds days across month and year ends", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2027-03-01", -1)).toBe("2027-02-28");
  });

  it("reads the date and time in the user's time zone", () => {
    const instant = new Date("2027-01-11T23:30:00Z");
    expect(nowInTimeZone("Africa/Accra", instant)).toEqual({ date: "2027-01-11", time: "23:30" });
    expect(nowInTimeZone("Asia/Tokyo", instant)).toEqual({ date: "2027-01-12", time: "08:30" });
  });
});

describe("overlaps", () => {
  it("treats back-to-back classes as not overlapping", () => {
    const a = { dayOfWeek: 0, startTime: "10:00", endTime: "11:00" };
    expect(timesOverlap(a, { dayOfWeek: 0, startTime: "11:00", endTime: "12:00" })).toBe(false);
    expect(timesOverlap(a, { dayOfWeek: 0, startTime: "10:30:00", endTime: "11:30:00" })).toBe(
      true,
    );
    expect(timesOverlap(a, { dayOfWeek: 1, startTime: "10:00", endTime: "11:00" })).toBe(false);
  });

  it("finds clashing slots within one class", () => {
    expect(
      findInternalOverlaps([
        { dayOfWeek: 0, startTime: "10:00", endTime: "12:00" },
        { dayOfWeek: 2, startTime: "10:00", endTime: "12:00" },
        { dayOfWeek: 0, startTime: "11:00", endTime: "13:00" },
      ]),
    ).toEqual([[0, 2]]);
  });

  it("reports clashes with other classes only when the terms overlap", () => {
    const existing = [
      schedule({ id: "same-term" }),
      schedule({
        id: "next-term",
        courseName: "Algorithms",
        startDate: "2027-05-01",
        endDate: "2027-08-31",
      }),
    ];
    const candidate = {
      ...term,
      slots: [{ dayOfWeek: 0, startTime: "11:00", endTime: "13:00" }],
    };
    expect(findScheduleOverlaps(candidate, existing)).toEqual([
      {
        scheduleId: "same-term",
        courseName: "Data Structures",
        dayOfWeek: 0,
        startTime: "10:00",
        endTime: "12:00",
      },
    ]);
    // The class being edited is never compared with itself.
    expect(findScheduleOverlaps(candidate, existing, "same-term")).toEqual([]);
  });
});

describe("occurrences", () => {
  const schedules = [
    schedule(),
    schedule({
      id: "b",
      courseName: "Statistics",
      slots: [
        { dayOfWeek: 0, startTime: "08:00", endTime: "09:00" },
        { dayOfWeek: 3, startTime: "14:00", endTime: "15:00" },
      ],
    }),
  ];

  it("lists a day's classes in start order, only within the term", () => {
    expect(occurrencesOn("2027-01-11", schedules).map((o) => o.courseName)).toEqual([
      "Statistics",
      "Data Structures",
    ]);
    expect(occurrencesOn("2027-01-04", schedules)).toEqual([]); // before the term
    expect(occurrencesOn("2027-05-03", schedules)).toEqual([]); // after the term
  });

  it("skips classes that already ended today and looks ahead", () => {
    const upcoming = upcomingOccurrences(schedules, { date: "2027-01-11", time: "09:30" }, 3);
    expect(upcoming.map((o) => `${o.date} ${o.startTime} ${o.courseName}`)).toEqual([
      "2027-01-11 10:00 Data Structures",
      "2027-01-14 14:00 Statistics",
      "2027-01-18 08:00 Statistics",
    ]);
  });

  it("separates past terms", () => {
    const { current, past } = splitByTerm(
      [schedule(), schedule({ id: "old", endDate: "2026-12-18" })],
      "2027-01-11",
    );
    expect(current.map((s) => s.id)).toEqual(["a"]);
    expect(past.map((s) => s.id)).toEqual(["old"]);
  });
});

describe("classScheduleSchema", () => {
  function form(entries: [string, string][]) {
    const data = new FormData();
    for (const [key, value] of entries) data.append(key, value);
    return readClassForm(data);
  }

  const valid: [string, string][] = [
    ["courseName", "  Data Structures "],
    ["courseCode", ""],
    ["venue", " LT 1 "],
    ["startDate", "2027-01-11"],
    ["endDate", "2027-04-30"],
    ["slotDay", "0"],
    ["slotStart", "10:00"],
    ["slotEnd", "12:00"],
    ["slotDay", "3"],
    ["slotStart", "10:00"],
    ["slotEnd", "12:00"],
  ];

  it("parses repeated slot fields and trims text", () => {
    expect(classScheduleSchema.parse(form(valid))).toEqual({
      courseName: "Data Structures",
      courseCode: null,
      venue: "LT 1",
      startDate: "2027-01-11",
      endDate: "2027-04-30",
      slots: [
        { dayOfWeek: 0, startTime: "10:00", endTime: "12:00" },
        { dayOfWeek: 3, startTime: "10:00", endTime: "12:00" },
      ],
    });
  });

  it("rejects end times before start times, reversed dates and missing slots", () => {
    const result = classScheduleSchema.safeParse({
      ...form(valid),
      endDate: "2027-01-10",
      slots: [{ dayOfWeek: "1", startTime: "12:00", endTime: "11:00" }],
    });
    expect(result.success).toBe(false);
    const paths = result.error?.issues.map((issue) => issue.path.join("."));
    expect(paths).toContain("slots.0.endTime");

    const reversed = classScheduleSchema.safeParse({ ...form(valid), endDate: "2027-01-10" });
    expect(reversed.error?.issues.map((issue) => issue.path.join("."))).toEqual(["endDate"]);

    const empty = classScheduleSchema.safeParse({ ...form(valid), slots: [] });
    expect(empty.error?.issues.map((issue) => issue.path.join("."))).toEqual(["slots"]);
  });

  it("rejects two overlapping times for the same class", () => {
    const result = classScheduleSchema.safeParse({
      ...form(valid),
      slots: [
        { dayOfWeek: "0", startTime: "10:00", endTime: "12:00" },
        { dayOfWeek: "0", startTime: "11:00", endTime: "12:30" },
      ],
    });
    expect(result.error?.issues.map((issue) => issue.path.join("."))).toEqual([
      "slots.1.startTime",
    ]);
  });
});
