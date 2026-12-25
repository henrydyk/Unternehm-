/**
 * Why an activity was rejected. Codes plus the numbers needed to explain them;
 * the German sentences live in src/i18n (one place for all strings).
 */
export type RejectReason =
  // GPS and check-in
  | { code: 'mocked_location' }
  | { code: 'no_signal' }
  // Every source: the activity's time does not fit the server's clock
  | { code: 'time_mismatch' }
  // GPS
  | { code: 'car_sustained'; seconds: number; /** Older rows lack it: 30 (running). */ kmh?: number }
  | { code: 'car_stop_and_go'; cycles: number }
  | { code: 'implausible_share'; sharePct: number; maxPct: number }
  | {
      code: 'gps_too_short';
      distanceM: number;
      movingS: number;
      minDistanceM: number;
      /** null when time does not count (cycling). */
      minMovingS: number | null;
    }
  // Health
  | { code: 'manual_entry' }
  | { code: 'no_heart_rate' }
  | { code: 'heart_rate_low'; avgBpm: number; minBpm: number }
  | { code: 'workout_too_short'; durationS: number; minDurationS: number }
  | { code: 'workout_too_old'; endedMinutesAgo: number; maxMinutes: number }
  // Check-in
  | { code: 'venue_unknown' }
  | { code: 'checkin_outside'; distanceM: number }
  | { code: 'session_too_short'; durationS: number; minDurationS: number }
  | { code: 'inside_share_low'; sharePct: number; minPct: number };

export type RejectCode = RejectReason['code'];
