/**
 * Returns today's date in YYYY-MM-DD for the given timezone offset (JS getTimezoneOffset convention).
 */
export function getLocalTodayDate(tzOffsetMinutes = 0, now = new Date()): string {
  const shiftedMs = now.getTime() - tzOffsetMinutes * 60_000;
  return new Date(shiftedMs).toISOString().slice(0, 10);
}

/**
 * Given a local calendar date YYYY-MM-DD and tzOffsetMinutes (JS getTimezoneOffset convention),
 * returns the UTC [startIso, endIso) bounds for that local day.
 */
export function getLocalDayUtcBounds(
  dateStr: string,
  tzOffsetMinutes = 0
): { startUtc: string; endUtc: string } {
  const [y, m, d] = dateStr.split('-').map(Number);
  const startMs = Date.UTC(y, m - 1, d) + tzOffsetMinutes * 60_000;
  const endMs = startMs + 86_400_000;
  return {
    startUtc: new Date(startMs).toISOString(),
    endUtc: new Date(endMs).toISOString()
  };
}

/**
 * Converts a UTC ISO-8601 timestamp into a local YYYY-MM-DD calendar date.
 */
export function toLocalDateString(isoTimestamp: string, tzOffsetMinutes = 0): string {
  const ms = Date.parse(isoTimestamp) - tzOffsetMinutes * 60_000;
  return new Date(ms).toISOString().slice(0, 10);
}

/**
 * Shifts a YYYY-MM-DD date string by `deltaDays` (positive or negative).
 */
export function addDaysToDateString(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const ms = Date.UTC(y, m - 1, d) + deltaDays * 86_400_000;
  return new Date(ms).toISOString().slice(0, 10);
}
