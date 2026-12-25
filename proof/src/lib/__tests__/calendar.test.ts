import { describe, expect, it } from 'vitest';

import type { FeedItem } from '@/data/types';

import {
  addMonths,
  calendarFrom,
  countProofDaysInMonth,
  monthOf,
  monthWeeks,
  postsByDay,
  streakDays,
} from '../calendar';

describe('proof calendar', () => {
  // Friday, 25 December 2026
  const today = '2026-12-25';

  it('steps through months across the year boundary', () => {
    expect(monthOf(today)).toBe('2026-12');
    expect(addMonths('2026-12', 1)).toBe('2027-01');
    expect(addMonths('2026-01', -1)).toBe('2025-12');
    expect(addMonths('2026-12', -11)).toBe('2026-01');
  });

  it('goes back 12 months, to the 1st of the oldest one', () => {
    expect(calendarFrom(today)).toBe('2026-01-01');
    expect(calendarFrom('2026-03-31', 2)).toBe('2026-02-01');
  });

  it('lays a month out Monday to Sunday, with gaps for the neighbor months', () => {
    // December 2026 starts on a Tuesday and ends on a Thursday.
    const weeks = monthWeeks('2026-12', today);
    expect(weeks).toHaveLength(5);
    expect(weeks[0]?.map((d) => d?.day ?? null)).toEqual([null, 1, 2, 3, 4, 5, 6]);
    expect(weeks[4]?.map((d) => d?.day ?? null)).toEqual([28, 29, 30, 31, null, null, null]);
    const days = weeks.flat().filter((d) => d !== null);
    expect(days.find((d) => d.today)?.date).toBe(today);
    expect(days.filter((d) => d.future).map((d) => d.day)).toEqual([26, 27, 28, 29, 30, 31]);
  });

  it('builds six rows when a month needs them', () => {
    // August 2026 starts on a Saturday.
    expect(monthWeeks('2026-08', today)).toHaveLength(6);
  });

  it('counts proof days of the month up to today, each once', () => {
    const days = ['2026-12-25', '2026-12-25', '2026-12-01', '2026-11-30', '2026-12-26'];
    expect(countProofDaysInMonth('2026-12', today, days)).toBe(2);
  });

  it('groups posts by their Berlin day', () => {
    const item = (id: string, createdAt: string) => ({ post: { id, createdAt } }) as unknown as FeedItem;
    // 23:30 UTC on the 24th is already the 25th in Berlin (UTC+1).
    const byDay = postsByDay([
      item('a', '2026-12-24T23:30:00Z'),
      item('b', '2026-12-25T08:00:00Z'),
      item('c', '2026-12-24T10:00:00Z'),
    ]);
    expect(byDay.get('2026-12-25')?.map((i) => i.post.id)).toEqual(['a', 'b']);
    expect(byDay.get('2026-12-24')?.map((i) => i.post.id)).toEqual(['c']);
  });

  it('the running streak lights its days; a broken one none', () => {
    expect(streakDays(3, '2026-12-24', today)).toEqual(['2026-12-24', '2026-12-23', '2026-12-22']);
    expect(streakDays(3, '2026-12-22', today)).toEqual([]);
  });
});
