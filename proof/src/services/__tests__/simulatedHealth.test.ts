import { describe, expect, it } from 'vitest';

import { WORKOUT_SCENARIOS } from '@/dev/testWorkouts';
import { verifyHealthWorkout } from '@/verification/health';

import { SimulatedHealthProvider } from '../health/SimulatedHealthProvider';

const NOW = Date.UTC(2026, 11, 10, 18, 0, 0);

describe('SimulatedHealthProvider', () => {
  const expected = {
    valid: [],
    manual: ['manual_entry'],
    lowHeartRate: ['heart_rate_low'],
    noHeartRate: ['no_heart_rate'],
    tooShort: ['workout_too_short'],
    tooOld: ['workout_too_old'],
  } as const;

  it.each(WORKOUT_SCENARIOS)('scenario %s produces exactly its verification result', async (scenario) => {
    const provider = new SimulatedHealthProvider(() => NOW);
    provider.setScenario(scenario);
    const [workout] = await provider.getRecentWorkouts('gym', NOW - 86_400_000);
    const result = verifyHealthWorkout(workout!, NOW);
    expect(result.reasons.map((r) => r.code)).toEqual(expected[scenario]);
  });

  it('only returns workouts that ended after `since`', async () => {
    const provider = new SimulatedHealthProvider(() => NOW);
    provider.setScenario('tooOld');
    expect(await provider.getRecentWorkouts('gym', NOW - 60 * 60_000)).toEqual([]);
  });
});
