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
    /** Fixes less accurate than this are dropped. */
    maxAccuracyM: 30,
    /**
     * Segments are built between fixes at least this far apart in time, so
     * normal GPS jitter between 1-second fixes does not look like a sprint.
     * Fixes that jump further than `jump.distanceM` are always kept.
     */
    minSegmentS: 5,
    /** Hiking: fast walking or a short jog downhill, never car speed. */
    maxSegmentSpeedKmh: { run: 25, ride: 60, hike: 15 },
    /** More than 200 m in less than 5 s. */
    jump: { distanceM: 200, withinS: 5 },
    car: {
      /** At least 60 s in a row faster than this (running 30 km/h, hiking 20 km/h; not cycling). */
      sustainedKmh: { run: 30, ride: null, hike: 20 },
      minSustainedS: 60,
      /** Stop-and-go: from standstill to car speed within seconds, again and again. */
      stopAndGo: { stopKmh: 5, goKmh: { run: 25, ride: 45, hike: 20 }, withinS: 15, minCycles: 3 },
    },
    /** Below this speed you are standing, not moving (for "15 min" of running). */
    movingKmh: 3,
    maxImplausibleShare: 0.1,
    min: {
      /**
       * A bit of movement every day counts: no sport needs more than 20 min
       * (Tim's decision, December 2026). Running: 2 km OR 15 min in motion.
       */
      run: { distanceM: 2000, movingS: 15 * 60 },
      /** Cycling: 5 km OR 20 min in motion. */
      ride: { distanceM: 5000, movingS: 20 * 60 },
      /** Hiking: 3 km OR 20 min in motion. */
      hike: { distanceM: 3000, movingS: 20 * 60 },
    },
    /** Fixes may lie this far outside [startedAt, endedAt]; others are ignored. */
    windowToleranceS: 10,
  },
  health: {
    minDurationS: 20 * 60,
    minAvgHeartRateBpm: 90,
    minHeartRateSamples: 1,
    maxAgeAfterEndS: 2 * 60 * 60,
  },
  checkin: {
    toleranceM: 30,
    /** Fixes less accurate than this never count as "on the pitch". */
    maxAccuracyM: 50,
    sampleIntervalS: 3 * 60,
    /** 20 min like everything else (was 45 min in the briefing). */
    minDurationS: 20 * 60,
    minInsideShare: 0.8,
    venueSearchRadiusM: 500,
  },
  /** Clock check for every submission, against the server's own time. */
  submission: {
    /** The phone's clock may be a little ahead. */
    maxFutureS: 5 * 60,
    /** Submit within a day (e.g. after being offline). */
    maxAgeS: 24 * 60 * 60,
  },
  post: {
    maxDelayAfterVerificationS: 60 * 60,
  },
  privacy: {
    trimEachEndM: 300,
    minRouteForMapM: 1000,
    rawTrackRetentionDays: 7,
    /** Public routes keep a point only every 10 m (smaller, and less exact). */
    publicPointSpacingM: 10,
  },
  streak: {
    timeZone: 'Europe/Berlin',
  },
} as const;

export type GpsSport = keyof typeof RULES.gps.maxSegmentSpeedKmh;
/** Workouts from Apple Health / Health Connect. */
export type HealthSport = 'gym' | 'swim';
/** Check-in at an OpenStreetMap place: a pitch, or a climbing/bouldering gym. */
export type CheckinSport = 'team' | 'climb';
export type VerifiedSport = GpsSport | HealthSport | CheckinSport;

export const GPS_SPORTS: readonly GpsSport[] = ['run', 'ride', 'hike'];
export const HEALTH_SPORTS: readonly HealthSport[] = ['gym', 'swim'];
export const CHECKIN_SPORTS: readonly CheckinSport[] = ['team', 'climb'];
