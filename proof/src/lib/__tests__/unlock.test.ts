import { describe, expect, it } from 'vitest';

import { isLocked } from '../unlock';

describe('proof lock', () => {
  const today = '2026-12-25';
  const base = { authorId: 'friend', me: 'me', today };

  it("hides a friend's proof from today while mine is missing", () => {
    expect(isLocked({ ...base, createdAt: '2026-12-25T09:00:00Z', myLastProofDate: '2026-12-24' })).toBe(true);
    expect(isLocked({ ...base, createdAt: '2026-12-25T09:00:00Z', myLastProofDate: null })).toBe(true);
  });

  it('opens once I posted today', () => {
    expect(isLocked({ ...base, createdAt: '2026-12-25T09:00:00Z', myLastProofDate: today })).toBe(false);
  });

  it('never hides older proofs or my own', () => {
    expect(isLocked({ ...base, createdAt: '2026-12-24T09:00:00Z', myLastProofDate: null })).toBe(false);
    expect(isLocked({ ...base, authorId: 'me', createdAt: '2026-12-25T09:00:00Z', myLastProofDate: null })).toBe(false);
  });

  it('counts by the Berlin day', () => {
    // 23:30 UTC on the 24th is the 25th in Berlin.
    expect(isLocked({ ...base, createdAt: '2026-12-24T23:30:00Z', myLastProofDate: '2026-12-24' })).toBe(true);
  });
});
