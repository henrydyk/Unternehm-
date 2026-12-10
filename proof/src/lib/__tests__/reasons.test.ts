import { describe, expect, it } from 'vitest';

import type { RejectReason } from '@/data/types';

import { describeReason } from '../reasons';

describe('describeReason', () => {
  it('explains a too-short run with numbers', () => {
    const reason: RejectReason = {
      code: 'gps_too_short',
      distanceM: 1211,
      movingS: 394,
      minDistanceM: 2000,
      minMovingS: 900,
    };
    expect(describeReason(reason)).toBe(
      'Zu kurz: 1,21 km und 6 Min. in Bewegung. Nötig sind 2 km oder 15 Min.',
    );
  });

  it('explains a too-short ride without time', () => {
    expect(
      describeReason({ code: 'gps_too_short', distanceM: 4000, movingS: 900, minDistanceM: 5000, minMovingS: null }),
    ).toBe('Zu kurz: 4,00 km. Nötig sind 5 km.');
  });

  it('has a sentence for every code', () => {
    const all: RejectReason[] = [
      { code: 'mocked_location' },
      { code: 'no_signal' },
      { code: 'car_sustained', seconds: 250 },
      { code: 'car_stop_and_go', cycles: 18 },
      { code: 'implausible_share', sharePct: 33, maxPct: 10 },
      { code: 'manual_entry' },
      { code: 'no_heart_rate' },
      { code: 'heart_rate_low', avgBpm: 82, minBpm: 90 },
      { code: 'workout_too_short', durationS: 840, minDurationS: 1200 },
      { code: 'workout_too_old', endedMinutesAgo: 190, maxMinutes: 120 },
      { code: 'checkin_outside', distanceM: 169 },
      { code: 'session_too_short', durationS: 1800, minDurationS: 2700 },
      { code: 'inside_share_low', sharePct: 29, minPct: 80 },
    ];
    for (const reason of all) expect(describeReason(reason).length).toBeGreaterThan(20);
    expect(describeReason({ code: 'car_sustained', seconds: 250 })).toContain('4 Min.');
    expect(describeReason({ code: 'workout_too_old', endedMinutesAgo: 190, maxMinutes: 120 })).toContain('2 Std.');
  });
});
