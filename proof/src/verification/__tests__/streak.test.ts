import { describe, expect, it } from 'vitest';

import { effectiveStreak, streakAfterProof } from '../streak';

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
