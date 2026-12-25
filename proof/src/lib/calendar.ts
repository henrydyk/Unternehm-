import { effectiveStreak } from '@/verification/streak';
import { addDays, daysBetween, weekStartOf } from '@/verification/time';

/** Weeks the profile calendar shows, the current one included. */
export const PROOF_CALENDAR_WEEKS = 16;

export interface CalendarDay {
  /** YYYY-MM-DD (Europe/Berlin) */
  date: string;
  proof: boolean;
  today: boolean;
  /** Later this week: drawn empty. */
  future: boolean;
}

/** The first day the calendar shows: Monday, `weeks - 1` weeks before this one. */
export function calendarStart(today: string, weeks = PROOF_CALENDAR_WEEKS): string {
  return addDays(weekStartOf(today), -7 * (weeks - 1));
}

/** Columns of Monday–Sunday, oldest week first, with the days that have a proof. */
export function calendarWeeks(
  today: string,
  proofDays: Iterable<string>,
  weeks = PROOF_CALENDAR_WEEKS,
): CalendarDay[][] {
  const proofs = new Set(proofDays);
  const start = calendarStart(today, weeks);
  return Array.from({ length: weeks }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => {
      const date = addDays(start, w * 7 + d);
      return { date, proof: proofs.has(date), today: date === today, future: daysBetween(today, date) > 0 };
    }),
  );
}

/** Proof days within the shown weeks (up to today). */
export function countProofDays(today: string, proofDays: Iterable<string>, weeks = PROOF_CALENDAR_WEEKS): number {
  const start = calendarStart(today, weeks);
  let n = 0;
  for (const day of new Set(proofDays)) {
    if (daysBetween(start, day) >= 0 && daysBetween(day, today) >= 0) n++;
  }
  return n;
}

/**
 * The days of the running streak. By the hard-streak rule each of them had a
 * proof, also when that post was deleted later; the calendar shows them too.
 */
export function streakDays(streakCurrent: number, lastProofDate: string | null, today: string): string[] {
  const n = effectiveStreak(streakCurrent, lastProofDate, today);
  if (!lastProofDate || n === 0) return [];
  return Array.from({ length: n }, (_, i) => addDays(lastProofDate, -i));
}
