import { describe, expect, it } from 'vitest';

import { ageInYears, checkBirthdate, parseIsoDate } from '../age';
import { RULES } from '../rules';

describe('parseIsoDate', () => {
  it('accepts real dates', () => {
    expect(parseIsoDate('2004-02-29')).toEqual({ year: 2004, month: 2, day: 29 });
  });
  it('rejects impossible dates', () => {
    expect(parseIsoDate('2003-02-29')).toBeNull();
    expect(parseIsoDate('2001-13-01')).toBeNull();
    expect(parseIsoDate('2001-04-31')).toBeNull();
    expect(parseIsoDate('01.04.2001')).toBeNull();
  });
});

describe('ageInYears', () => {
  it('counts a birthday only once it has happened', () => {
    expect(ageInYears('2008-12-10', '2026-12-09')).toBe(17);
    expect(ageInYears('2008-12-10', '2026-12-10')).toBe(18);
  });
  it('counts a leap-day birthday on 1 March in non-leap years', () => {
    expect(ageInYears('2008-02-29', '2026-02-28')).toBe(17);
    expect(ageInYears('2008-02-29', '2026-03-01')).toBe(18);
  });
});

describe('checkBirthdate (16+)', () => {
  const today = '2026-12-10';
  it('uses 16 as the minimum age', () => {
    expect(RULES.account.minAgeYears).toBe(16);
  });
  it('lets 16-year-olds in on their birthday', () => {
    expect(checkBirthdate('2010-12-10', today)).toEqual({ ok: true, age: 16 });
  });
  it('blocks one day before the 16th birthday', () => {
    expect(checkBirthdate('2010-12-11', today)).toEqual({ ok: false, reason: 'tooYoung' });
  });
  it('lets 17-year-olds in and blocks 13-year-olds', () => {
    expect(checkBirthdate('2009-06-01', today)).toEqual({ ok: true, age: 17 });
    expect(checkBirthdate('2013-05-01', today)).toEqual({ ok: false, reason: 'tooYoung' });
  });
  it('handles leap-day birthdays (the 16th birthday is always on 29 February)', () => {
    expect(checkBirthdate('2008-02-29', '2024-02-28')).toEqual({ ok: false, reason: 'tooYoung' });
    expect(checkBirthdate('2008-02-29', '2024-02-29')).toEqual({ ok: true, age: 16 });
  });
  it('rejects invalid, future and implausible dates', () => {
    expect(checkBirthdate('2001-02-30', today)).toEqual({ ok: false, reason: 'invalid' });
    expect(checkBirthdate('2030-01-01', today)).toEqual({ ok: false, reason: 'future' });
    expect(checkBirthdate('1890-01-01', today)).toEqual({ ok: false, reason: 'implausible' });
  });
});
