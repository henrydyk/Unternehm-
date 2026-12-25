import { verifyCheckin } from './checkin.ts';
import { verifyGpsActivity } from './gps.ts';
import { verifyHealthWorkout } from './health.ts';
import { isOsmId, type VenueInput } from './osm.ts';
import { publicRoute } from './privacy.ts';
import type { RejectReason } from './reasons.ts';
import {
  CHECKIN_SPORTS,
  GPS_SPORTS,
  HEALTH_SPORTS,
  RULES,
  type CheckinSport,
  type GpsSport,
  type HealthSport,
} from './rules.ts';
import type { HealthWorkout, HeartRateSample, LatLng, LngLatRing, TrackPoint } from './types.ts';

/**
 * What the app sends when an activity ends, and how it is judged. The app
 * runs this as a preview, the Edge Function `verify-activity` runs the same
 * code with the server's clock, and only its answer counts.
 */

export type ActivitySubmission =
  | { source: 'gps'; sport: GpsSport; startedAt: number; endedAt: number; points: TrackPoint[] }
  | { source: 'health'; sport: HealthSport; workout: HealthWorkout }
  | {
      source: 'checkin';
      sport: CheckinSport;
      venue: VenueInput;
      startedAt: number;
      endedAt: number;
      /** Location queries every 3 min; the first one is the check-in. */
      pings: TrackPoint[];
    };

export interface EvaluatedActivity {
  sport: ActivitySubmission['sport'];
  source: ActivitySubmission['source'];
  /** Unix epoch milliseconds. */
  startedAt: number;
  endedAt: number;
  ok: boolean;
  /** Empty when ok. */
  reasons: RejectReason[];
  durationS: number;
  /** Whole meters (GPS, and swimming from the watch). */
  distanceM: number | null;
  /** Whole seconds per km (GPS only, null without distance). */
  avgPaceSPerKm: number | null;
  avgHeartRateBpm: number | null;
  activeEnergyKcal: number | null;
  /** Private raw fixes to keep for 7 days (GPS and check-in), else null. */
  rawFixes: TrackPoint[] | null;
  /** Trimmed public route, or null (rejected, no GPS, or shorter than 1 km). */
  route: LatLng[] | null;
}

/**
 * The activity must have ended recently by the judge's clock. A phone with a
 * wrong clock (or edited timestamps) fails here. Workouts have their own,
 * stricter age rule, so only the future counts for them.
 */
function timeMismatch(endedAt: number, nowMs: number, checkAge: boolean): RejectReason | null {
  const rules = RULES.submission;
  if (endedAt > nowMs + rules.maxFutureS * 1000) return { code: 'time_mismatch' };
  if (checkAge && endedAt < nowMs - rules.maxAgeS * 1000) return { code: 'time_mismatch' };
  return null;
}

/**
 * Judges a submission at `nowMs`. For a check-in, `venuePolygon` is the pitch
 * as the judge knows it (the server looks it up in OpenStreetMap itself):
 * `null` means OpenStreetMap has no such pitch; left out, the polygon the
 * phone sent is used.
 */
export function evaluateSubmission(
  input: ActivitySubmission,
  nowMs: number,
  venuePolygon?: LngLatRing | null,
): EvaluatedActivity {
  const base = {
    sport: input.sport,
    source: input.source,
    distanceM: null,
    avgPaceSPerKm: null,
    avgHeartRateBpm: null,
    activeEnergyKcal: null,
    rawFixes: null,
    route: null,
  };
  const withClock = (reasons: RejectReason[], endedAt: number) => {
    const mismatch = timeMismatch(endedAt, nowMs, input.source !== 'health');
    const all = mismatch ? [mismatch, ...reasons] : reasons;
    return { ok: all.length === 0, reasons: all };
  };

  switch (input.source) {
    case 'gps': {
      const v = verifyGpsActivity(input);
      const verdict = withClock(v.reasons, input.endedAt);
      return {
        ...base,
        startedAt: input.startedAt,
        endedAt: input.endedAt,
        ...verdict,
        durationS: v.durationS,
        distanceM: Math.round(v.distanceM),
        avgPaceSPerKm: v.avgPaceSPerKm === null ? null : Math.round(v.avgPaceSPerKm),
        rawFixes: input.points,
        route: verdict.ok ? publicRoute(v.routePoints) : null,
      };
    }
    case 'health': {
      const { workout } = input;
      const v = verifyHealthWorkout(workout, nowMs);
      return {
        ...base,
        startedAt: workout.startedAt,
        endedAt: workout.endedAt,
        ...withClock(v.reasons, workout.endedAt),
        durationS: v.durationS,
        // The watch counts the lengths; manual entries are rejected above.
        distanceM:
          input.sport === 'swim' && workout.distanceM != null && workout.distanceM > 0
            ? Math.round(workout.distanceM)
            : null,
        avgHeartRateBpm: v.avgHeartRateBpm,
        activeEnergyKcal: v.activeEnergyKcal === null ? null : Math.round(v.activeEnergyKcal),
      };
    }
    case 'checkin': {
      const v = verifyCheckin({
        venue: venuePolygon ?? input.venue.polygon,
        pings: input.pings,
        startedAt: input.startedAt,
        endedAt: input.endedAt,
      });
      const reasons: RejectReason[] = venuePolygon === null ? [{ code: 'venue_unknown' }] : v.reasons;
      return {
        ...base,
        startedAt: input.startedAt,
        endedAt: input.endedAt,
        ...withClock(reasons, input.endedAt),
        durationS: v.durationS,
        rawFixes: input.pings,
      };
    }
  }
}

// ---------------------------------------------------------------------------
// Parsing: the server gets JSON from the internet and trusts none of it.

export const SUBMISSION_LIMITS = {
  maxDurationS: 12 * 60 * 60,
  maxTrackPoints: 50_000,
  maxPings: 500,
  maxHeartRateSamples: 20_000,
  maxPolygonPoints: 5_000,
  maxTextLength: 200,
} as const;

export type ParseResult<T> = { ok: true; value: T } | { ok: false; error: string };

class InvalidInput extends Error {}

const fail = (path: string, what: string): never => {
  throw new InvalidInput(`${path}: ${what}`);
};

function record(value: unknown, path: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) fail(path, 'expected an object');
  return value as Record<string, unknown>;
}

function num(value: unknown, path: string, min = -Infinity, max = Infinity): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) fail(path, 'expected a number');
  const n = value as number;
  if (n < min || n > max) fail(path, `out of range ${min}..${max}`);
  return n;
}

function nullableNum(value: unknown, path: string, min = -Infinity, max = Infinity): number | null {
  return value === null || value === undefined ? null : num(value, path, min, max);
}

function bool(value: unknown, path: string): boolean {
  if (typeof value !== 'boolean') fail(path, 'expected true or false');
  return value as boolean;
}

function text(value: unknown, path: string): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'string') fail(path, 'expected text');
  const s = (value as string).trim();
  if (s.length > SUBMISSION_LIMITS.maxTextLength) fail(path, 'too long');
  return s || null;
}

function list(value: unknown, path: string, max: number): unknown[] {
  if (!Array.isArray(value)) fail(path, 'expected a list');
  const items = value as unknown[];
  if (items.length > max) fail(path, `more than ${max} entries`);
  return items;
}

/** Epoch milliseconds between 2020 and 2100. */
const timestamp = (value: unknown, path: string) => num(value, path, 1_577_836_800_000, 4_102_444_800_000);

function trackPoint(value: unknown, path: string): TrackPoint {
  const p = record(value, path);
  return {
    lat: num(p.lat, `${path}.lat`, -90, 90),
    lng: num(p.lng, `${path}.lng`, -180, 180),
    ts: timestamp(p.ts, `${path}.ts`),
    accuracy: nullableNum(p.accuracy, `${path}.accuracy`, 0),
    speed: nullableNum(p.speed, `${path}.speed`),
    mocked: bool(p.mocked, `${path}.mocked`),
  };
}

function heartRateSample(value: unknown, path: string): HeartRateSample {
  const s = record(value, path);
  const sample: HeartRateSample = { ts: timestamp(s.ts, `${path}.ts`), bpm: num(s.bpm, `${path}.bpm`, 0, 400) };
  if (s.userEntered !== undefined) sample.userEntered = bool(s.userEntered, `${path}.userEntered`);
  return sample;
}

function ring(value: unknown, path: string): LngLatRing {
  const points = list(value, path, SUBMISSION_LIMITS.maxPolygonPoints);
  if (points.length < 3) fail(path, 'needs at least 3 corners');
  return points.map((point, i) => {
    const pair = list(point, `${path}[${i}]`, 2);
    if (pair.length !== 2) fail(`${path}[${i}]`, 'expected [lng, lat]');
    return [num(pair[0], `${path}[${i}][0]`, -180, 180), num(pair[1], `${path}[${i}][1]`, -90, 90)];
  });
}

function timeWindow(o: Record<string, unknown>): { startedAt: number; endedAt: number } {
  const startedAt = timestamp(o.startedAt, 'startedAt');
  const endedAt = timestamp(o.endedAt, 'endedAt');
  if (endedAt < startedAt) fail('endedAt', 'before startedAt');
  if (endedAt - startedAt > SUBMISSION_LIMITS.maxDurationS * 1000) fail('endedAt', 'activity too long');
  return { startedAt, endedAt };
}

function parse(json: unknown): ActivitySubmission {
  const o = record(json, 'body');
  switch (o.source) {
    case 'gps': {
      if (!(GPS_SPORTS as readonly unknown[]).includes(o.sport)) fail('sport', 'expected run, ride or hike');
      const points = list(o.points, 'points', SUBMISSION_LIMITS.maxTrackPoints);
      return {
        source: 'gps',
        sport: o.sport as GpsSport,
        ...timeWindow(o),
        points: points.map((p, i) => trackPoint(p, `points[${i}]`)),
      };
    }
    case 'health': {
      if (!(HEALTH_SPORTS as readonly unknown[]).includes(o.sport)) fail('sport', 'expected gym or swim');
      const w = record(o.workout, 'workout');
      const window = timeWindow(w);
      const id = text(w.id, 'workout.id');
      if (!id) fail('workout.id', 'missing');
      const samples = list(w.heartRate, 'workout.heartRate', SUBMISSION_LIMITS.maxHeartRateSamples);
      return {
        source: 'health',
        sport: o.sport as HealthSport,
        workout: {
          id: id as string,
          ...window,
          userEntered: bool(w.userEntered, 'workout.userEntered'),
          heartRate: samples.map((s, i) => heartRateSample(s, `workout.heartRate[${i}]`)),
          activeEnergyKcal: nullableNum(w.activeEnergyKcal, 'workout.activeEnergyKcal', 0, 100_000),
          ...(w.distanceM === undefined
            ? {}
            : { distanceM: nullableNum(w.distanceM, 'workout.distanceM', 0, 100_000) }),
          sourceName: text(w.sourceName, 'workout.sourceName'),
        },
      };
    }
    case 'checkin': {
      if (!(CHECKIN_SPORTS as readonly unknown[]).includes(o.sport)) fail('sport', 'expected team or climb');
      const v = record(o.venue, 'venue');
      if (!isOsmId(v.osmId)) fail('venue.osmId', 'expected way/<id> or relation/<id>');
      const pings = list(o.pings, 'pings', SUBMISSION_LIMITS.maxPings);
      return {
        source: 'checkin',
        sport: o.sport as CheckinSport,
        venue: {
          osmId: v.osmId as string,
          name: text(v.name, 'venue.name'),
          sport: text(v.sport, 'venue.sport'),
          polygon: ring(v.polygon, 'venue.polygon'),
        },
        ...timeWindow(o),
        pings: pings.map((p, i) => trackPoint(p, `pings[${i}]`)),
      };
    }
    default:
      return fail('source', 'expected gps, health or checkin');
  }
}

/** Checks untrusted JSON and returns a clean copy (unknown fields dropped). */
export function parseActivitySubmission(json: unknown): ParseResult<ActivitySubmission> {
  try {
    return { ok: true, value: parse(json) };
  } catch (error) {
    if (error instanceof InvalidInput) return { ok: false, error: error.message };
    throw error;
  }
}
