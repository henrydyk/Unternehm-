import { afterEach, describe, expect, it } from 'vitest';

import { formatChallengeValue } from '@/lib/challenge';
import { formatDayMonth, formatKm, formatLongDate, formatMeters, formatSpeedKmh, formatTimeAgo } from '@/lib/format';
import { sponsoredGoalLabel } from '@/lib/sponsored';

import { de } from '../de';
import { en } from '../en';
import { currentLanguage, languageFromTags, resolveLanguage, setLanguage, t } from '../index';

afterEach(() => setLanguage('de'));

/** Every leaf as "path: kind" (functions, strings, array lengths). */
function shape(value: unknown, path = ''): string[] {
  if (typeof value === 'function') return [`${path}: function/${value.length}`];
  if (typeof value === 'string') return [`${path}: string`];
  if (Array.isArray(value))
    return [`${path}: array/${value.length}`, ...value.flatMap((v, i) => shape(v, `${path}[${i}]`))];
  if (value && typeof value === 'object') {
    return Object.keys(value)
      .sort()
      .flatMap((k) => shape((value as Record<string, unknown>)[k], path ? `${path}.${k}` : k));
  }
  return [`${path}: ${typeof value}`];
}

function texts(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.flatMap(texts);
  if (value && typeof value === 'object') return Object.values(value).flatMap(texts);
  return [];
}

describe('languages', () => {
  it('English has exactly the German keys, also in venue sports', () => {
    expect(shape(en)).toEqual(shape(de));
  });

  it('no German left in the English texts', () => {
    // Language names stay in their own language ("Deutsch").
    const german = texts(en).filter((s) => /[äöüß]|\b(und|oder|nicht|mit|der|die|das|Freunde|Tage)\b/i.test(s));
    expect(german).toEqual([]);
  });

  it('German phones get German, every other language English', () => {
    expect(languageFromTags(['de-DE'])).toBe('de');
    expect(languageFromTags(['de-AT', 'en-US'])).toBe('de');
    expect(languageFromTags(['en-GB'])).toBe('en');
    expect(languageFromTags(['fr-FR', 'de-DE'])).toBe('en');
    expect(languageFromTags([null, 'de_CH'])).toBe('de');
    expect(languageFromTags([])).toBe('en');
    expect(resolveLanguage('auto', ['de-DE'])).toBe('de');
    expect(resolveLanguage('en', ['de-DE'])).toBe('en');
  });

  it('switching swaps the texts in place, so imports stay valid', () => {
    const before = t;
    setLanguage('en');
    expect(t).toBe(before);
    expect(currentLanguage()).toBe('en');
    expect(t.tabs.friends).toBe('Friends');
    setLanguage('de');
    expect(t.tabs.friends).toBe('Freunde');
  });

  it('numbers and dates follow the language', () => {
    expect([formatKm(5234), formatMeters(12500), formatSpeedKmh(10000, 1450), formatDayMonth('2026-12-07')]).toEqual([
      '5,23',
      '12.500',
      '24,8',
      '07.12.',
    ]);
    expect(formatLongDate('2026-12-25')).toBe('Freitag, 25. Dezember');
    setLanguage('en');
    expect([formatKm(5234), formatMeters(12500), formatSpeedKmh(10000, 1450), formatDayMonth('2026-12-07')]).toEqual([
      '5.23',
      '12,500',
      '24.8',
      'Dec 7',
    ]);
    expect(formatLongDate('2026-12-25')).toBe('Friday, December 25');
    expect(formatLongDate('2026-12-25', true)).toBe('Fri, December 25');
    expect(formatTimeAgo('2026-12-25T10:00:00Z', new Date('2026-12-25T10:05:00Z'))).toBe('5 min ago');
    expect(formatChallengeValue('distance', 23820)).toEqual({ value: '23.8', unit: 'km' });
    const period = { startsOn: '2026-12-21', endsOn: '2026-12-27' };
    expect(sponsoredGoalLabel({ metric: 'distance', goal: 25_000, sport: 'run', ...period })).toBe('25 km · Running');
    expect(sponsoredGoalLabel({ metric: 'days', goal: 5, sport: null, ...period })).toBe('Active on 5 of 7 days');
    expect(sponsoredGoalLabel({ metric: 'days', goal: 5, sport: 'hike', ...period }, true)).toBe(
      '5 of 7 days · Hiking',
    );
    expect(formatChallengeValue('days', 1)).toEqual({ value: '1', unit: 'active day' });
  });
});
