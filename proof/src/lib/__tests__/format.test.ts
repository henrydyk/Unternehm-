import { describe, expect, it } from 'vitest';

import {
  formatClock,
  formatCountdown,
  formatDayMonth,
  formatDuration,
  formatKm,
  formatLongDate,
  formatPace,
  formatSpeedKmh,
  formatTimeAgo,
  formatWeekRange,
} from '../format';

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

describe('formatSpeedKmh', () => {
  it('formats km/h with a decimal comma', () => {
    expect(formatSpeedKmh(12_000, 1742)).toBe('24,8');
    expect(formatSpeedKmh(0, 100)).toBe('–');
  });
});

describe('formatClock', () => {
  it('pads hours and minutes', () => {
    expect(formatClock(new Date(2026, 11, 10, 7, 5))).toBe('07:05');
  });
});

describe('formatCountdown', () => {
  it('shows hours and minutes, rounded down', () => {
    expect(formatCountdown((5 * 60 + 12) * 60_000 + 59_000)).toBe('5 Std. 12 Min.');
    expect(formatCountdown(60 * 60_000)).toBe('1 Std. 0 Min.');
    expect(formatCountdown(12 * 60_000)).toBe('12 Min.');
    expect(formatCountdown(59_000)).toBe('unter 1 Min.');
    expect(formatCountdown(-5)).toBe('unter 1 Min.');
  });
});

describe('formatWeekRange', () => {
  it('writes day and month the German way', () => {
    expect(formatDayMonth('2026-01-05')).toBe('05.01.');
    expect(formatWeekRange('2026-12-28', '2027-01-03')).toBe('28.12. – 03.01.');
  });

  it('writes the weekday and month name for the calendar', () => {
    expect(formatLongDate('2026-12-25')).toBe('Freitag, 25. Dezember');
    expect(formatLongDate('2026-03-01')).toBe('Sonntag, 1. März');
    expect(formatLongDate('2026-12-24', true)).toBe('Do., 24. Dezember');
  });
});
