import { t } from '@/i18n';
import { effectiveStreak } from '@/verification/streak';
import { addDays, berlinDate, berlinMidnight, berlinOffsetMinutes } from '@/verification/time';

/** Times one can pick, as full hours in Europe/Berlin. */
export const REMINDER_HOURS = [18, 19, 20, 21, 22] as const;
export type ReminderHour = (typeof REMINDER_HOURS)[number];

export interface ReminderSettings {
  enabled: boolean;
  hour: ReminderHour;
}

export const DEFAULT_REMINDER_SETTINGS: ReminderSettings = { enabled: false, hour: 20 };

/** Planned this many days ahead; every app start and every post plans again. */
export const REMINDER_DAYS = 7;

export interface PlannedReminder {
  /** One per Berlin day, e.g. streak-2026-12-25. */
  id: string;
  at: Date;
  title: string;
  body: string;
}

export function isReminderHour(value: unknown): value is ReminderHour {
  return (REMINDER_HOURS as readonly unknown[]).includes(value);
}

/** The instant of a full hour on a Berlin calendar day (daylight saving included). */
export function berlinHourOn(isoDate: string, hour: number): Date {
  const midnight = berlinMidnight(isoDate);
  const guess = midnight + hour * 3_600_000;
  const shift = berlinOffsetMinutes(new Date(guess)) - berlinOffsetMinutes(new Date(midnight));
  return new Date(guess - shift * 60_000);
}

/**
 * Evening reminders for the next days: none for today once there is a proof
 * today or the time has passed. Today's text names the streak at stake; later
 * days are generic, because nobody knows yet whether the streak survives.
 */
export function planReminders(input: {
  now: Date;
  hour: number;
  streakCurrent: number;
  lastProofDate: string | null;
  days?: number;
}): PlannedReminder[] {
  const { now, hour, days = REMINDER_DAYS } = input;
  const today = berlinDate(now);
  const streak = effectiveStreak(input.streakCurrent, input.lastProofDate, today);
  const hoursLeft = 24 - hour;
  const planned: PlannedReminder[] = [];

  for (let d = 0; d < days; d++) {
    const day = addDays(today, d);
    const at = berlinHourOn(day, hour);
    if (at.getTime() <= now.getTime()) continue;
    if (d === 0 && input.lastProofDate === today) continue;
    const text =
      d > 0
        ? t.reminders.later(hoursLeft)
        : streak > 0
          ? t.reminders.atRisk(streak, hoursLeft)
          : t.reminders.noStreak(hoursLeft);
    planned.push({ id: `streak-${day}`, at, ...text });
  }
  return planned;
}
