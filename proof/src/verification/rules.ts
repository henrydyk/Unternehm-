/**
 * All verification thresholds in one place.
 *
 * This folder must stay free of React Native / Expo imports: the same files
 * run later unchanged inside the Supabase Edge Function (Deno).
 */
export const RULES = {
  account: {
    minAgeYears: 18,
  },
  gps: {
    maxAccuracyM: 30,
    maxSegmentSpeedKmh: { run: 25, ride: 60 },
    jump: { distanceM: 200, withinS: 5 },
    car: { runSpeedKmh: 30, minSustainedS: 60 },
    maxImplausibleShare: 0.1,
    min: {
      run: { distanceM: 2000, durationS: 15 * 60 },
      ride: { distanceM: 5000 },
    },
  },
  health: {
    minDurationS: 20 * 60,
    minAvgHeartRateBpm: 90,
    maxAgeAfterEndS: 2 * 60 * 60,
  },
  checkin: {
    toleranceM: 30,
    sampleIntervalS: 3 * 60,
    minDurationS: 45 * 60,
    minInsideShare: 0.8,
    venueSearchRadiusM: 500,
  },
  post: {
    maxDelayAfterVerificationS: 60 * 60,
  },
  privacy: {
    trimEachEndM: 300,
    minRouteForMapM: 1000,
    rawTrackRetentionDays: 7,
  },
  streak: {
    timeZone: 'Europe/Berlin',
  },
} as const;
