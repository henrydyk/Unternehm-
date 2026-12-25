import { describe, expect, it } from 'vitest';

import { calendarStart, calendarWeeks, countProofDays, streakDays } from '../calendar';

describe('proof calendar', () => {
  // Friday, 25 December 2026
  const today = '2026-12-25';

  it('starts on the Monday 15 weeks before this week', () => {
    expect(calendarStart(today)).toBe('2026-09-07');
    expect(calendarStart('2026-12-21', 2)).toBe('2026-12-14');
  });

  it('builds Monday–Sunday columns with proofs, today and the rest of the week', () => {
    const weeks = calendarWeeks(today, ['2026-12-24', '2026-12-25', '2026-12-14', '2026-01-01'], 2);
    expect(weeks.map((w) => w.map((d) => d.date.slice(8)))).toEqual([
      ['14', '15', '16', '17', '18', '19', '20'],
      ['21', '22', '23', '24', '25', '26', '27'],
    ]);
    expect(weeks[0]?.[0]?.proof).toBe(true);
    expect(weeks[1]?.filter((d) => d.proof).map((d) => d.date)).toEqual(['2026-12-24', '2026-12-25']);
    expect(weeks[1]?.find((d) => d.today)?.date).toBe(today);
    expect(weeks[1]?.filter((d) => d.future).map((d) => d.date)).toEqual(['2026-12-26', '2026-12-27']);
  });

  it('counts each shown day once', () => {
    expect(countProofDays(today, ['2026-12-25', '2026-12-25', '2026-12-14', '2026-12-13', '2026-12-26'], 2)).toBe(2);
  });

  it('the running streak lights its days; a broken one none', () => {
    expect(streakDays(3, '2026-12-24', today)).toEqual(['2026-12-24', '2026-12-23', '2026-12-22']);
    expect(streakDays(3, '2026-12-22', today)).toEqual([]);
  });
});
