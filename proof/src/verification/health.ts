import type { RejectReason } from './reasons.ts';
import { RULES } from './rules.ts';
import type { HealthWorkout } from './types.ts';

export interface HealthVerification {
  ok: boolean;
  reasons: RejectReason[];
  durationS: number;
  /** Mean of the recorded samples inside the workout, rounded; null without samples. */
  avgHeartRateBpm: number | null;
  activeEnergyKcal: number | null;
  /** Recorded (not typed-in) samples inside the workout window. */
  heartRateSamples: number;
}

/**
 * Checks a gym workout from Apple Health / Health Connect.
 * `now` is when the user wants to use it (normally: right now).
 */
export function verifyHealthWorkout(workout: HealthWorkout, now: number): HealthVerification {
  const rules = RULES.health;
  const durationS = Math.max(0, Math.round((workout.endedAt - workout.startedAt) / 1000));

  const samples = workout.heartRate.filter(
    (s) =>
      !s.userEntered &&
      s.ts >= workout.startedAt &&
      s.ts <= workout.endedAt &&
      Number.isFinite(s.bpm) &&
      s.bpm > 0,
  );
  const avg = samples.length > 0 ? samples.reduce((sum, s) => sum + s.bpm, 0) / samples.length : null;
  const avgHeartRateBpm = avg === null ? null : Math.round(avg);

  const reasons: RejectReason[] = [];
  if (workout.userEntered) {
    reasons.push({ code: 'manual_entry' });
  } else {
    if (samples.length < rules.minHeartRateSamples || avg === null) {
      reasons.push({ code: 'no_heart_rate' });
    } else if (avg < rules.minAvgHeartRateBpm) {
      reasons.push({ code: 'heart_rate_low', avgBpm: avgHeartRateBpm ?? 0, minBpm: rules.minAvgHeartRateBpm });
    }
    if (durationS < rules.minDurationS) {
      reasons.push({ code: 'workout_too_short', durationS, minDurationS: rules.minDurationS });
    }
    const sinceEndS = (now - workout.endedAt) / 1000;
    if (sinceEndS > rules.maxAgeAfterEndS) {
      reasons.push({
        code: 'workout_too_old',
        endedMinutesAgo: Math.floor(sinceEndS / 60),
        maxMinutes: rules.maxAgeAfterEndS / 60,
      });
    }
  }

  return {
    ok: reasons.length === 0,
    reasons,
    durationS,
    avgHeartRateBpm,
    activeEnergyKcal: workout.activeEnergyKcal === null ? null : Math.round(workout.activeEnergyKcal),
    heartRateSamples: samples.length,
  };
}
