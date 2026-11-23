/**
 * Calendar-date and wall-clock helpers (client- and server-safe).
 *
 * Calendar dates are "YYYY-MM-DD" strings and times are "HH:MM" strings, both
 * in the user's time zone. Date arithmetic uses UTC internally so it is never
 * affected by the server's own time zone or DST.
 */

export const DAY_NAMES = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;

export const DAY_SHORT_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

/** True for a real calendar date in YYYY-MM-DD form (rejects 2027-02-30). */
export function isIsoDate(value: string): boolean {
  if (!DATE_PATTERN.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

/** True for a 24-hour HH:MM time. */
export function isTime(value: string): boolean {
  return TIME_PATTERN.test(value);
}

/** Normalises database times ("10:00:00") to "10:00". */
export function toHourMinute(time: string): string {
  return time.slice(0, 5);
}

/** 0 = Monday … 6 = Sunday, matching class_slots.day_of_week. */
export function dayOfWeek(isoDate: string): number {
  const utcDay = new Date(`${isoDate}T00:00:00Z`).getUTCDay(); // 0 = Sunday
  return (utcDay + 6) % 7;
}

export function addDays(isoDate: string, days: number): string {
  const date = new Date(`${isoDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** The current date and time in an IANA time zone. */
export function nowInTimeZone(timeZone: string, now: Date = new Date()) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(now)
      .map((part) => [part.type, part.value]),
  );
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    time: `${parts.hour}:${parts.minute}`,
  };
}

/** "10:00" → "10:00" (24h) — kept as a single place to change display format later. */
export function formatTime(time: string): string {
  return toHourMinute(time);
}

/** "2027-01-11" → "11 Jan 2027". */
export function formatDate(isoDate: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${isoDate}T00:00:00Z`));
}

/** UTC offset of a time zone at an instant, in milliseconds (minute precision). */
function timeZoneOffsetMs(timeZone: string, timestamp: number): number {
  const minute = Math.floor(timestamp / 60_000) * 60_000;
  const local = nowInTimeZone(timeZone, new Date(minute));
  const [y, m, d] = local.date.split("-").map(Number);
  const [hh, mm] = local.time.split(":").map(Number);
  return Date.UTC(y, m - 1, d, hh, mm) - minute;
}

/**
 * Converts a wall-clock date and time in `timeZone` to a UTC instant.
 * Times skipped by a DST change resolve to the equivalent time after the change.
 */
export function zonedTimeToUtc(isoDate: string, time: string, timeZone: string): Date {
  const [y, m, d] = isoDate.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  const asIfUtc = Date.UTC(y, m - 1, d, hh, mm);
  // Two passes: the offset at the first guess may differ across a DST change.
  const firstGuess = asIfUtc - timeZoneOffsetMs(timeZone, asIfUtc);
  const secondGuess = asIfUtc - timeZoneOffsetMs(timeZone, firstGuess);
  const local = nowInTimeZone(timeZone, new Date(secondGuess));
  if (local.date === isoDate && local.time === time) return new Date(secondGuess);
  // The time doesn't exist (skipped by spring-forward): use the later candidate,
  // which is the same distance after the change.
  return new Date(Math.max(firstGuess, secondGuess));
}

/** A UTC instant as a wall-clock date and time in `timeZone`. */
export function utcToZonedTime(instant: Date, timeZone: string) {
  return nowInTimeZone(timeZone, instant);
}

/** Whole calendar days from `fromDate` to `toDate` (both YYYY-MM-DD). */
export function daysBetween(fromDate: string, toDate: string): number {
  return Math.round(
    (Date.parse(`${toDate}T00:00:00Z`) - Date.parse(`${fromDate}T00:00:00Z`)) / 86_400_000,
  );
}

/** "Fri, 14 Mar 2027, 17:00" in the user's time zone (year omitted when `withYear` is false). */
export function formatInstant(instant: Date, timeZone: string, withYear = true): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone,
    weekday: "short",
    day: "numeric",
    month: "short",
    year: withYear ? "numeric" : undefined,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(instant);
}

/** "Monday 11 January 2027" (or without the year). */
export function formatLongDate(isoDate: string, withYear = true): string {
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: withYear ? "numeric" : undefined,
    timeZone: "UTC",
  }).format(new Date(`${isoDate}T00:00:00Z`));
}

/** "January 2027". */
export function formatMonth(isoDate: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${isoDate}T00:00:00Z`));
}
