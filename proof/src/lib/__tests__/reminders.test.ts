import { describe, expect, it } from 'vitest';

import { berlinHourOn, planReminders } from '../reminders';

describe('berlinHourOn', () => {
  it('is the Berlin wall clock in winter, summer and on switch days', () => {
    expect(berlinHourOn('2026-12-25', 20).toISOString()).toBe('2026-12-25T19:00:00.000Z');
    expect(berlinHourOn('2026-07-01', 20).toISOString()).toBe('2026-07-01T18:00:00.000Z');
    // Clocks go forward on 29 March 2026 and back on 25 October 2026.
    expect(berlinHourOn('2026-03-29', 20).toISOString()).toBe('2026-03-29T18:00:00.000Z');
    expect(berlinHourOn('2026-10-25', 20).toISOString()).toBe('2026-10-25T19:00:00.000Z');
  });
});

describe('planReminders', () => {
  const now = new Date('2026-12-25T10:00:00Z'); // 11:00 in Berlin

  it('reminds today with the streak at stake, then every following evening', () => {
    const plan = planReminders({ now, hour: 20, streakCurrent: 12, lastProofDate: '2026-12-24', days: 3 });
    expect(plan.map((p) => p.id)).toEqual(['streak-2026-12-25', 'streak-2026-12-26', 'streak-2026-12-27']);
    expect(plan[0]?.at.toISOString()).toBe('2026-12-25T19:00:00.000Z');
    expect(plan[0]?.title).toContain('12er-Streak');
    expect(plan[0]?.body).toContain('4 Std.');
    expect(plan[1]?.title).not.toContain('12');
  });

  it('skips today once today’s proof is posted', () => {
    const plan = planReminders({ now, hour: 20, streakCurrent: 13, lastProofDate: '2026-12-25', days: 2 });
    expect(plan.map((p) => p.id)).toEqual(['streak-2026-12-26']);
  });

  it('skips today once the time has passed', () => {
    const late = new Date('2026-12-25T20:30:00Z'); // 21:30 in Berlin
    const plan = planReminders({ now: late, hour: 21, streakCurrent: 3, lastProofDate: '2026-12-24', days: 2 });
    expect(plan.map((p) => p.id)).toEqual(['streak-2026-12-26']);
  });

  it('a broken streak gets the text for a new start', () => {
    const plan = planReminders({ now, hour: 18, streakCurrent: 9, lastProofDate: '2026-12-20', days: 1 });
    expect(plan[0]?.title).toBe('Zeit für deinen Proof');
    expect(plan[0]?.body).toContain('6 Std.');
  });
});
