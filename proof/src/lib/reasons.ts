import type { RejectReason } from '@/data/types';
import { t } from '@/i18n';

import { formatKm } from './format';

const minutes = (seconds: number) => Math.floor(seconds / 60);

/** One German sentence per rejection reason. */
export function describeReason(reason: RejectReason): string {
  const R = t.activity.reasons;
  switch (reason.code) {
    case 'mocked_location':
      return R.mocked_location;
    case 'no_signal':
      return R.no_signal;
    case 'time_mismatch':
      return R.time_mismatch;
    case 'car_sustained':
      return R.car_sustained(reason.seconds, reason.kmh ?? 30);
    case 'car_stop_and_go':
      return R.car_stop_and_go(reason.cycles);
    case 'implausible_share':
      return R.implausible_share(reason.sharePct, reason.maxPct);
    case 'gps_too_short':
      return R.gps_too_short(
        formatKm(reason.distanceM),
        minutes(reason.movingS),
        String(reason.minDistanceM / 1000),
        reason.minMovingS === null ? null : minutes(reason.minMovingS),
      );
    case 'manual_entry':
      return R.manual_entry;
    case 'no_heart_rate':
      return R.no_heart_rate;
    case 'heart_rate_low':
      return R.heart_rate_low(reason.avgBpm, reason.minBpm);
    case 'workout_too_short':
      return R.workout_too_short(minutes(reason.durationS), minutes(reason.minDurationS));
    case 'workout_too_old':
      return R.workout_too_old(reason.maxMinutes / 60);
    case 'venue_unknown':
      return R.venue_unknown;
    case 'checkin_outside':
      return R.checkin_outside(reason.distanceM);
    case 'session_too_short':
      return R.session_too_short(minutes(reason.durationS), minutes(reason.minDurationS));
    case 'inside_share_low':
      return R.inside_share_low(reason.sharePct, reason.minPct);
  }
}
