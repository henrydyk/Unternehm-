import { describe, expect, it } from 'vitest';

import { addDays, berlinDate, berlinOffsetMinutes, daysBetween } from '../time';

describe('Europe/Berlin calendar', () => {
  it('uses CET (+1) in winter and CEST (+2) in summer', () => {
    expect(berlinOffsetMinutes(new Date('2026-01-15T12:00:00Z'))).toBe(60);
    expect(berlinOffsetMinutes(new Date('2026-07-15T12:00:00Z'))).toBe(120);
  });
  it('switches exactly at 01:00 UTC on the last Sunday of March and October', () => {
    // 2026: 29 March and 25 October
    expect(berlinOffsetMinutes(new Date('2026-03-29T00:59:59Z'))).toBe(60);
    expect(berlinOffsetMinutes(new Date('2026-03-29T01:00:00Z'))).toBe(120);
    expect(berlinOffsetMinutes(new Date('2026-10-25T00:59:59Z'))).toBe(120);
    expect(berlinOffsetMinutes(new Date('2026-10-25T01:00:00Z'))).toBe(60);
  });
  it('rolls over to the next day at Berlin midnight, not UTC midnight', () => {
    expect(berlinDate(new Date('2026-12-10T22:59:00Z'))).toBe('2026-12-10');
    expect(berlinDate(new Date('2026-12-10T23:00:00Z'))).toBe('2026-12-11');
    expect(berlinDate(new Date('2026-07-10T21:59:00Z'))).toBe('2026-07-10');
    expect(berlinDate(new Date('2026-07-10T22:00:00Z'))).toBe('2026-07-11');
  });
  it('adds and counts days across month and year ends', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(daysBetween('2026-12-30', '2027-01-02')).toBe(3);
  });
});
