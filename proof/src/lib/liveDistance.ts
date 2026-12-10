import type { TrackPoint } from '@/data/types';
import { haversineM } from '@/verification/geo';
import { RULES, type GpsSport } from '@/verification/rules';

/**
 * Running distance for the live screen. Only a rough preview with the same
 * basic filters (accuracy, speed); the real check runs after "Stop".
 */
export interface LiveDistance {
  last: TrackPoint | null;
  distanceM: number;
}

export const emptyLiveDistance = (): LiveDistance => ({ last: null, distanceM: 0 });

const MIN_STEP_MS = 3000;

export function addFix(state: LiveDistance, fix: TrackPoint, sport: GpsSport): LiveDistance {
  if (fix.accuracy === null || fix.accuracy > RULES.gps.maxAccuracyM) return state;
  if (!state.last) return { last: fix, distanceM: state.distanceM };
  const dt = fix.ts - state.last.ts;
  if (dt < MIN_STEP_MS) return state;
  const d = haversineM(state.last, fix);
  const kmh = (d / (dt / 1000)) * 3.6;
  const plausible = kmh <= RULES.gps.maxSegmentSpeedKmh[sport];
  return { last: fix, distanceM: state.distanceM + (plausible ? d : 0) };
}
