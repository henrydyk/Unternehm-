import { describe, expect, it } from 'vitest';

import { challengeDaysLeft, challengePhase, challengeValue, rankLeaderboard } from '../challenge';

describe('challengePhase', () => {
  const week = ['2026-12-07', '2026-12-13'] as const;
  it('is upcoming before Monday, running Monday to Sunday, finished after', () => {
    expect(challengePhase(...week, '2026-12-06')).toBe('upcoming');
    expect(challengePhase(...week, '2026-12-07')).toBe('running');
    expect(challengePhase(...week, '2026-12-13')).toBe('running');
    expect(challengePhase(...week, '2026-12-14')).toBe('finished');
  });
  it('counts the days left including today', () => {
    expect(challengeDaysLeft('2026-12-13', '2026-12-07')).toBe(7);
    expect(challengeDaysLeft('2026-12-13', '2026-12-13')).toBe(1);
    expect(challengeDaysLeft('2026-12-13', '2026-12-14')).toBe(0);
  });
});

describe('challengeValue', () => {
  const proofs = [
    { distanceM: 8420, durationS: 2671, day: '2026-12-07' },
    { distanceM: null, durationS: 3720, day: '2026-12-07' }, // gym: no distance, same day
    { distanceM: 5100, durationS: 1600, day: '2026-12-09' },
  ];
  it('sums meters, seconds or counts proofs', () => {
    expect(challengeValue('distance', proofs)).toBe(13520);
    expect(challengeValue('minutes', proofs)).toBe(7991);
    expect(challengeValue('proofs', proofs)).toBe(3);
    expect(challengeValue('distance', [])).toBe(0);
  });
  it('counts each day with a proof once for active days', () => {
    expect(challengeValue('days', proofs)).toBe(2);
    expect(challengeValue('days', [])).toBe(0);
  });
});

describe('rankLeaderboard', () => {
  it('ranks by value, ties share a rank and are sorted by name', () => {
    const ranked = rankLeaderboard([
      { userId: 'a', username: 'mia', value: 3 },
      { userId: 'b', username: 'jonas', value: 5 },
      { userId: 'c', username: 'can', value: 3 },
      { userId: 'd', username: 'lena', value: 0 },
    ]);
    expect(ranked.map((r) => [r.username, r.rank])).toEqual([
      ['jonas', 1],
      ['can', 2],
      ['mia', 2],
      ['lena', 4],
    ]);
  });
});
