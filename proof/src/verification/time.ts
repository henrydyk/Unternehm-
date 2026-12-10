/**
 * Calendar helpers for Europe/Berlin.
 *
 * Implemented by hand (EU daylight saving rule) instead of Intl, so the result is
 * identical on Hermes (iOS/Android), Node (tests) and Deno (Edge Function).
 * EU rule: CEST (UTC+2) from the last Sunday of March 01:00 UTC
 * until the last Sunday of October 01:00 UTC, otherwise CET (UTC+1).
 */

function lastSundayUtc(year: number, monthIndex: number): number {
  // Day 0 of next month = last day of this month.
  const lastDay = new Date(Date.UTC(year, monthIndex + 1, 0));
  const dayOfWeek = lastDay.getUTCDay(); // 0 = Sunday
  return Date.UTC(year, monthIndex, lastDay.getUTCDate() - dayOfWeek, 1, 0, 0);
}

/** Offset of Europe/Berlin to UTC in minutes for the given instant. */
export function berlinOffsetMinutes(instant: Date): number {
  const year = instant.getUTCFullYear();
  const t = instant.getTime();
  const summerStart = lastSundayUtc(year, 2);
  const summerEnd = lastSundayUtc(year, 9);
  return t >= summerStart && t < summerEnd ? 120 : 60;
}

function pad(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

/** Calendar date (YYYY-MM-DD) in Europe/Berlin for the given instant. */
export function berlinDate(instant: Date): string {
  const local = new Date(instant.getTime() + berlinOffsetMinutes(instant) * 60_000);
  return `${local.getUTCFullYear()}-${pad(local.getUTCMonth() + 1)}-${pad(local.getUTCDate())}`;
}

/** Adds whole days to a YYYY-MM-DD date. */
export function addDays(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number) as [number, number, number];
  const date = new Date(Date.UTC(y, m - 1, d + days));
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

/** Whole days from a to b (both YYYY-MM-DD). Positive if b is later. */
export function daysBetween(a: string, b: string): number {
  const [ay, am, ad] = a.split('-').map(Number) as [number, number, number];
  const [by, bm, bd] = b.split('-').map(Number) as [number, number, number];
  return Math.round((Date.UTC(by, bm - 1, bd) - Date.UTC(ay, am - 1, ad)) / 86_400_000);
}

/** Monday (YYYY-MM-DD) of the Monday–Sunday week that contains the date. */
export function weekStartOf(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number) as [number, number, number];
  const dayOfWeek = (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7; // 0 = Monday
  return addDays(isoDate, -dayOfWeek);
}

/** The instant (epoch ms) at which the given Berlin calendar day begins. */
export function berlinMidnight(isoDate: string): number {
  const [y, m, d] = isoDate.split('-').map(Number) as [number, number, number];
  const utcMidnight = Date.UTC(y, m - 1, d);
  // Daylight saving switches at 01:00 UTC, never at midnight: one offset fits.
  for (const offset of [120, 60]) {
    const candidate = utcMidnight - offset * 60_000;
    if (berlinOffsetMinutes(new Date(candidate)) === offset) return candidate;
  }
  return utcMidnight - 60 * 60_000;
}

/** Milliseconds until the current Berlin day ends. */
export function msUntilBerlinMidnight(instant: Date): number {
  return berlinMidnight(addDays(berlinDate(instant), 1)) - instant.getTime();
}
