import { describe, expect, it } from 'vitest';

import { effectiveStreak, streakAfterProof, streakStatus } from '../streak';
import { berlinDate } from '../time';

describe('effectiveStreak (hard, no rest days)', () => {
  it('stays alive when the last proof was today', () => {
    expect(effectiveStreak(5, '2026-12-10', '2026-12-10')).toBe(5);
  });
  it('stays alive when the last proof was yesterday (today is not over)', () => {
    expect(effectiveStreak(5, '2026-12-09', '2026-12-10')).toBe(5);
  });
  it('drops to 0 after one full day without proof', () => {
    expect(effectiveStreak(27, '2026-12-08', '2026-12-10')).toBe(0);
  });
  it('is 0 without any proof', () => {
    expect(effectiveStreak(0, null, '2026-12-10')).toBe(0);
  });
});

describe('streakAfterProof (mirrors the posts trigger)', () => {
  it('starts at 1 for the first proof', () => {
    expect(streakAfterProof({ streakCurrent: 0, streakBest: 0, lastProofDate: null }, '2026-12-10')).toEqual({
      streakCurrent: 1,
      streakBest: 1,
      lastProofDate: '2026-12-10',
    });
  });
  it('keeps the streak for a second proof on the same day', () => {
    expect(streakAfterProof({ streakCurrent: 4, streakBest: 9, lastProofDate: '2026-12-10' }, '2026-12-10')).toEqual({
      streakCurrent: 4,
      streakBest: 9,
      lastProofDate: '2026-12-10',
    });
  });
  it('adds 1 the day after and raises the best streak', () => {
    expect(streakAfterProof({ streakCurrent: 9, streakBest: 9, lastProofDate: '2026-12-09' }, '2026-12-10')).toEqual({
      streakCurrent: 10,
      streakBest: 10,
      lastProofDate: '2026-12-10',
    });
  });
  it('starts again at 1 after a missed day, best stays', () => {
    expect(streakAfterProof({ streakCurrent: 27, streakBest: 30, lastProofDate: '2026-12-08' }, '2026-12-10')).toEqual({
      streakCurrent: 1,
      streakBest: 30,
      lastProofDate: '2026-12-10',
    });
  });
});

describe('streakStatus', () => {
  it('is safe after a proof today and at risk when the last proof was yesterday', () => {
    expect(streakStatus(5, '2026-12-10', '2026-12-10')).toBe('safe');
    expect(streakStatus(5, '2026-12-09', '2026-12-10')).toBe('atRisk');
    expect(streakStatus(5, '2026-12-08', '2026-12-10')).toBe('none');
    expect(streakStatus(0, null, '2026-12-10')).toBe('none');
  });
});

describe('hard streak across Berlin midnight and daylight saving', () => {
  const post = (state: Parameters<typeof streakAfterProof>[0], iso: string) =>
    streakAfterProof(state, berlinDate(new Date(iso)));
  const start = { streakCurrent: 0, streakBest: 0, lastProofDate: null };

  it('23:30 and 00:30 Berlin time are two days in winter (UTC+1)', () => {
    const day1 = post(start, '2026-12-10T22:30:00Z'); // 23:30 Berlin, Dec 10
    const day2 = post(day1, '2026-12-10T23:30:00Z'); // 00:30 Berlin, Dec 11
    expect(day2.streakCurrent).toBe(2);
  });

  it('counts the day before and after the spring switch correctly (UTC+2 from March 29)', () => {
    const sat = post(start, '2026-03-28T22:30:00Z'); // 23:30 Berlin, Sat Mar 28 (CET)
    const sun = post(sat, '2026-03-28T23:30:00Z'); // 00:30 Berlin, Sun Mar 29
    const mon = post(sun, '2026-03-29T22:30:00Z'); // 00:30 Berlin, Mon Mar 30 (CEST)
    expect([sat.lastProofDate, sun.lastProofDate, mon.lastProofDate]).toEqual(['2026-03-28', '2026-03-29', '2026-03-30']);
    expect(mon.streakCurrent).toBe(3);
  });

  it('a day without proof resets to 1, the best streak stays', () => {
    const day1 = post({ streakCurrent: 9, streakBest: 9, lastProofDate: '2026-12-08' }, '2026-12-10T08:00:00Z');
    expect(day1).toEqual({ streakCurrent: 1, streakBest: 9, lastProofDate: '2026-12-10' });
  });
});
