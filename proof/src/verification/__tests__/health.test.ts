import { describe, expect, it } from 'vitest';

import { verifyHealthWorkout } from '../health';
import type { HealthWorkout } from '../types';

const NOW = Date.UTC(2026, 11, 10, 18, 0, 0);
const MIN = 60_000;

function workout(overrides: Partial<HealthWorkout> = {}, bpm = 120): HealthWorkout {
  const endedAt = overrides.endedAt ?? NOW - 10 * MIN;
  const startedAt = overrides.startedAt ?? endedAt - 50 * MIN;
  const heartRate = [];
  for (let ts = startedAt; ts <= endedAt; ts += 5_000) heartRate.push({ ts, bpm });
  return {
    id: 'w1',
    startedAt,
    endedAt,
    userEntered: false,
    heartRate,
    activeEnergyKcal: 410.4,
    sourceName: 'Apple Watch',
    ...overrides,
  };
}

const codes = (w: HealthWorkout) => verifyHealthWorkout(w, NOW).reasons.map((r) => r.code);

describe('verifyHealthWorkout', () => {
  it('accepts a recorded 50 min workout with heart rate', () => {
    const result = verifyHealthWorkout(workout(), NOW);
    expect(result.ok).toBe(true);
    expect(result.durationS).toBe(50 * 60);
    expect(result.avgHeartRateBpm).toBe(120);
    expect(result.activeEnergyKcal).toBe(410);
  });

  it('rejects workouts typed in by hand', () => {
    expect(codes(workout({ userEntered: true }))).toEqual(['manual_entry']);
  });

  it('rejects workouts without heart rate samples', () => {
    expect(codes(workout({ heartRate: [] }))).toEqual(['no_heart_rate']);
  });

  it('ignores heart rate samples that were typed in by hand', () => {
    const w = workout();
    const typed = workout({ heartRate: w.heartRate.map((s) => ({ ...s, userEntered: true })) });
    expect(codes(typed)).toEqual(['no_heart_rate']);
  });

  it('ignores samples from outside the workout', () => {
    const w = workout();
    const outside = w.heartRate.map((s) => ({ ...s, ts: s.ts - 3 * 60 * MIN }));
    expect(codes(workout({ heartRate: outside }))).toEqual(['no_heart_rate']);
  });

  it('rejects an average heart rate below 90 bpm', () => {
    expect(verifyHealthWorkout(workout({}, 82), NOW).reasons).toEqual([
      { code: 'heart_rate_low', avgBpm: 82, minBpm: 90 },
    ]);
  });

  it('accepts exactly 90 bpm and 20 minutes', () => {
    const endedAt = NOW - MIN;
    const w = workout({ startedAt: endedAt - 20 * MIN, endedAt }, 90);
    expect(codes(w)).toEqual([]);
  });

  it('rejects workouts shorter than 20 minutes', () => {
    const endedAt = NOW - MIN;
    expect(codes(workout({ startedAt: endedAt - 15 * MIN, endedAt }))).toEqual(['workout_too_short']);
  });

  it('rejects workouts that ended more than 2 hours ago', () => {
    const endedAt = NOW - 2 * 60 * MIN - MIN;
    const w = workout({ startedAt: endedAt - 50 * MIN, endedAt });
    expect(verifyHealthWorkout(w, NOW).reasons).toEqual([
      { code: 'workout_too_old', endedMinutesAgo: 121, maxMinutes: 120 },
    ]);
  });
});
