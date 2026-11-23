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
