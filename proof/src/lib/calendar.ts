import type { FeedItem } from '@/data/types';
import { effectiveStreak } from '@/verification/streak';
import { addDays, berlinDate, daysBetween, weekStartOf } from '@/verification/time';

/** Months the profile calendar can go back, the current one included. */
export const CALENDAR_MONTHS = 12;

/** "2026-12-25" -> "2026-12" */
export function monthOf(isoDate: string): string {
  return isoDate.slice(0, 7);
}

/** "2026-12" + 1 -> "2027-01" */
export function addMonths(month: string, n: number): string {
  const [y, m] = month.split('-').map(Number) as [number, number];
  const total = y * 12 + (m - 1) + n;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, '0')}`;
}

/** The first day the calendar can show: the 1st of the oldest month. */
export function calendarFrom(today: string, months = CALENDAR_MONTHS): string {
  return `${addMonths(monthOf(today), -(months - 1))}-01`;
}

export interface MonthDay {
  /** YYYY-MM-DD (Europe/Berlin) */
  date: string;
  day: number;
  today: boolean;
  future: boolean;
}

/** Rows of Monday–Sunday for one month; `null` fills the days of the neighbor months. */
export function monthWeeks(month: string, today: string): (MonthDay | null)[][] {
  const first = `${month}-01`;
  const start = weekStartOf(first);
  const weeks: (MonthDay | null)[][] = [];
  for (let w = 0; ; w++) {
    const row = Array.from({ length: 7 }, (_, d) => {
      const date = addDays(start, w * 7 + d);
      if (monthOf(date) !== month) return null;
      return { date, day: Number(date.slice(8)), today: date === today, future: daysBetween(today, date) > 0 };
    });
    if (row.every((d) => d === null)) break;
    weeks.push(row);
  }
  return weeks;
}

/** Days with a proof in the month, up to today, each once. */
export function countProofDaysInMonth(month: string, today: string, proofDays: Iterable<string>): number {
  let n = 0;
  for (const day of new Set(proofDays)) {
    if (monthOf(day) === month && daysBetween(day, today) >= 0) n++;
  }
  return n;
}

/** Posts per Berlin day, newest first within the day (input order kept). */
export function postsByDay(items: readonly FeedItem[]): Map<string, FeedItem[]> {
  const byDay = new Map<string, FeedItem[]>();
  for (const item of items) {
    const day = berlinDate(new Date(item.post.createdAt));
    const list = byDay.get(day);
    if (list) list.push(item);
    else byDay.set(day, [item]);
  }
  return byDay;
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
