import { describe, expect, it } from 'vitest';

import { formatDuration, formatKm, formatPace, formatTimeAgo } from '../format';

describe('format', () => {
  it('formats durations', () => {
    expect(formatDuration(0)).toBe('0:00');
    expect(formatDuration(754)).toBe('12:34');
    expect(formatDuration(3723)).toBe('1:02:03');
  });
  it('formats km with a German decimal comma', () => {
    expect(formatKm(5234)).toBe('5,23');
    expect(formatKm(0)).toBe('0,00');
  });
  it('formats pace and hides absurd values', () => {
    expect(formatPace(312)).toBe('5:12');
    expect(formatPace(null)).toBe('–');
    expect(formatPace(0)).toBe('–');
    expect(formatPace(4000)).toBe('–');
  });
  it('formats relative time in German', () => {
    const now = new Date('2026-12-10T12:00:00Z');
    expect(formatTimeAgo('2026-12-10T11:59:30Z', now)).toBe('gerade eben');
    expect(formatTimeAgo('2026-12-10T11:55:00Z', now)).toBe('vor 5 Min.');
    expect(formatTimeAgo('2026-12-10T09:00:00Z', now)).toBe('vor 3 Std.');
    expect(formatTimeAgo('2026-12-09T10:00:00Z', now)).toBe('gestern');
    expect(formatTimeAgo('2026-12-06T12:00:00Z', now)).toBe('vor 4 Tagen');
  });
});
