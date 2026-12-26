import { RULES } from './rules.ts';

export interface ParsedDate {
  year: number;
  month: number;
  day: number;
}

/** Parses YYYY-MM-DD and rejects impossible dates such as 2001-02-30. */
export function parseIsoDate(value: string): ParsedDate | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1) return null;
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  if (day > daysInMonth) return null;
  return { year, month, day };
}

/** Full years between birthdate and today (both YYYY-MM-DD). */
export function ageInYears(birthdate: string, today: string): number | null {
  const b = parseIsoDate(birthdate);
  const t = parseIsoDate(today);
  if (!b || !t) return null;
  let age = t.year - b.year;
  if (t.month < b.month || (t.month === b.month && t.day < b.day)) age -= 1;
  return age;
}

export type BirthdateCheck =
  | { ok: true; age: number }
  | { ok: false; reason: 'invalid' | 'future' | 'tooYoung' | 'implausible' };

/**
 * Minimum-age gate (`RULES.account.minAgeYears`). Someone born on 29 Feb gets
 * a year older on 1 Mar in non-leap years, which the month/day comparison
 * above already handles.
 */
export function checkBirthdate(birthdate: string, today: string): BirthdateCheck {
  const age = ageInYears(birthdate, today);
  if (age === null) return { ok: false, reason: 'invalid' };
  if (birthdate > today) return { ok: false, reason: 'future' };
  if (age > 120) return { ok: false, reason: 'implausible' };
  if (age < RULES.account.minAgeYears) return { ok: false, reason: 'tooYoung' };
  return { ok: true, age };
}
