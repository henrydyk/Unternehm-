import { describe, expect, it } from 'vitest';

import { effectiveStreak } from '../streak';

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
