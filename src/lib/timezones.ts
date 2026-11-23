/** IANA time zone helpers (safe for client and server). */

export function isValidTimeZone(value: string): boolean {
  if (!value) return false;
  try {
    new Intl.DateTimeFormat("en", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

/** All time zones supported by the runtime, for the profile selector. */
export function listTimeZones(): string[] {
  return Intl.supportedValuesOf("timeZone");
}
