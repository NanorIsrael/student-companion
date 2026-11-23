import { addDays, dayOfWeek, toHourMinute } from "./dates";

/**
 * Pure timetable logic: overlap detection and expanding weekly classes into
 * dated occurrences. No database access, so it is shared by server and client
 * and unit-tested directly.
 */

export type Slot = {
  dayOfWeek: number;
  /** "HH:MM" (or "HH:MM:SS" from the database) */
  startTime: string;
  endTime: string;
};

export type DateRange = {
  /** "YYYY-MM-DD", inclusive */
  startDate: string;
  endDate: string;
};

export type ScheduleLike = DateRange & {
  id: string;
  courseName: string;
  courseCode: string | null;
  venue: string | null;
  slots: Slot[];
};

export function timesOverlap(a: Slot, b: Slot): boolean {
  return (
    a.dayOfWeek === b.dayOfWeek &&
    toHourMinute(a.startTime) < toHourMinute(b.endTime) &&
    toHourMinute(b.startTime) < toHourMinute(a.endTime)
  );
}

export function dateRangesOverlap(a: DateRange, b: DateRange): boolean {
  return a.startDate <= b.endDate && b.startDate <= a.endDate;
}

/** Indexes of slots in the same class that overlap each other (a form error). */
export function findInternalOverlaps(slots: Slot[]): [number, number][] {
  const pairs: [number, number][] = [];
  for (let i = 0; i < slots.length; i++) {
    for (let j = i + 1; j < slots.length; j++) {
      if (timesOverlap(slots[i], slots[j])) pairs.push([i, j]);
    }
  }
  return pairs;
}

export type ScheduleOverlap = {
  scheduleId: string;
  courseName: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
};

/**
 * Existing classes that clash with a new or edited class: same weekday,
 * overlapping times and overlapping term dates. `excludeId` skips the class being edited.
 */
export function findScheduleOverlaps(
  candidate: DateRange & { slots: Slot[] },
  existing: ScheduleLike[],
  excludeId?: string,
): ScheduleOverlap[] {
  const overlaps: ScheduleOverlap[] = [];
  for (const schedule of existing) {
    if (schedule.id === excludeId || !dateRangesOverlap(candidate, schedule)) continue;
    for (const slot of schedule.slots) {
      if (candidate.slots.some((c) => timesOverlap(c, slot))) {
        overlaps.push({
          scheduleId: schedule.id,
          courseName: schedule.courseName,
          dayOfWeek: slot.dayOfWeek,
          startTime: toHourMinute(slot.startTime),
          endTime: toHourMinute(slot.endTime),
        });
      }
    }
  }
  return overlaps;
}

export type ClassOccurrence = {
  scheduleId: string;
  courseName: string;
  courseCode: string | null;
  venue: string | null;
  date: string;
  startTime: string;
  endTime: string;
};

/** All classes held on a calendar date, sorted by start time. */
export function occurrencesOn(date: string, schedules: ScheduleLike[]): ClassOccurrence[] {
  const weekday = dayOfWeek(date);
  const result: ClassOccurrence[] = [];
  for (const schedule of schedules) {
    if (date < schedule.startDate || date > schedule.endDate) continue;
    for (const slot of schedule.slots) {
      if (slot.dayOfWeek !== weekday) continue;
      result.push({
        scheduleId: schedule.id,
        courseName: schedule.courseName,
        courseCode: schedule.courseCode,
        venue: schedule.venue,
        date,
        startTime: toHourMinute(slot.startTime),
        endTime: toHourMinute(slot.endTime),
      });
    }
  }
  return result.sort((a, b) => a.startTime.localeCompare(b.startTime));
}

/**
 * The next `limit` classes from now (in the user's time zone), skipping
 * classes that have already ended today. Looks ahead at most `horizonDays`.
 */
export function upcomingOccurrences(
  schedules: ScheduleLike[],
  now: { date: string; time: string },
  limit: number,
  horizonDays = 28,
): ClassOccurrence[] {
  const result: ClassOccurrence[] = [];
  for (let offset = 0; offset < horizonDays && result.length < limit; offset++) {
    const date = addDays(now.date, offset);
    for (const occurrence of occurrencesOn(date, schedules)) {
      if (offset === 0 && occurrence.endTime <= now.time) continue;
      result.push(occurrence);
      if (result.length === limit) break;
    }
  }
  return result;
}

/** Classes still running or yet to start, and classes whose term has ended. */
export function splitByTerm<T extends DateRange>(schedules: T[], today: string) {
  return {
    current: schedules.filter((s) => s.endDate >= today),
    past: schedules.filter((s) => s.endDate < today),
  };
}

/** Weekly timetable: for each day (Mon–Sun), its slots sorted by start time. */
export function groupByWeekday(schedules: ScheduleLike[]) {
  const days = Array.from({ length: 7 }, () => [] as (Slot & { schedule: ScheduleLike })[]);
  for (const schedule of schedules) {
    for (const slot of schedule.slots) days[slot.dayOfWeek].push({ ...slot, schedule });
  }
  for (const day of days) day.sort((a, b) => a.startTime.localeCompare(b.startTime));
  return days;
}
