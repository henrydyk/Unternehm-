/**
 * Simulated gym and swimming workouts (Apple Health / Health Connect style)
 * for the prototype: one case that passes and one for every rejection reason.
 */
import type { HealthSport } from '../verification/rules';
import type { HealthWorkout, HeartRateSample } from '../verification/types';

export const WORKOUT_SCENARIOS = ['valid', 'manual', 'lowHeartRate', 'noHeartRate', 'tooShort', 'tooOld'] as const;
export type WorkoutScenario = (typeof WORKOUT_SCENARIOS)[number];

const MIN = 60_000;

/** Heart rate every 5 s: sets push it up, rests bring it down. */
function heartRate(startedAt: number, endedAt: number, base: number, swing: number): HeartRateSample[] {
  const samples: HeartRateSample[] = [];
  for (let ts = startedAt; ts <= endedAt; ts += 5_000) {
    const t = (ts - startedAt) / 1000;
    const set = Math.sin((t / 150) * Math.PI * 2); // ~2.5 min per set + rest
    const warmup = Math.min(1, t / 300);
    samples.push({ ts, bpm: Math.round(base * (0.85 + 0.15 * warmup) + swing * set) });
  }
  return samples;
}

export function simulateWorkout(scenario: WorkoutScenario, now: number, sport: HealthSport = 'gym'): HealthWorkout {
  const swim = sport === 'swim';
  const minutesAgo = scenario === 'tooOld' ? 3 * 60 + 10 : 12;
  const durationMin = scenario === 'tooShort' ? 14 : swim ? 41 : 52;
  const endedAt = now - minutesAgo * MIN;
  const startedAt = endedAt - durationMin * MIN;

  const watch = 'Apple Watch (simuliert)';
  const base: HealthWorkout = {
    id: `sim-${sport}-${scenario}-${Math.floor(endedAt / MIN)}`,
    startedAt,
    endedAt,
    userEntered: false,
    heartRate: heartRate(startedAt, endedAt, swim ? 128 : 122, swim ? 10 : 18),
    activeEnergyKcal: Math.round(durationMin * (swim ? 9.1 : 7.4)),
    // About 2:10 per 100 m, in whole 25 m lengths.
    distanceM: swim ? Math.round(((durationMin * 60) / 130) * 4) * 25 : null,
    sourceName: watch,
  };

  switch (scenario) {
    case 'valid':
    case 'tooShort':
    case 'tooOld':
      return base;
    case 'manual':
      return { ...base, userEntered: true, heartRate: [], sourceName: 'Health-App (von Hand)' };
    case 'lowHeartRate':
      return { ...base, heartRate: heartRate(startedAt, endedAt, 84, 6), activeEnergyKcal: 160 };
    case 'noHeartRate':
      return { ...base, heartRate: [], sourceName: 'iPhone (simuliert)', activeEnergyKcal: null };
  }
}
