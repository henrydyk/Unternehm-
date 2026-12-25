import { haversineM } from './geo.ts';
import type { RejectReason } from './reasons.ts';
import { RULES, type GpsSport } from './rules.ts';
import type { TrackPoint } from './types.ts';

export interface GpsInput {
  sport: GpsSport;
  points: readonly TrackPoint[];
  /** Unix epoch milliseconds. */
  startedAt: number;
  endedAt: number;
}

export type SegmentKind = 'ok' | 'jump' | 'too_fast';

export interface Segment {
  from: TrackPoint;
  to: TrackPoint;
  distanceM: number;
  durationS: number;
  speedKmh: number;
  kind: SegmentKind;
}

export interface GpsVerification {
  ok: boolean;
  reasons: RejectReason[];
  /** Plausible distance only: unplausible segments do not count. */
  distanceM: number;
  /** Wall-clock time from start to stop. */
  durationS: number;
  /** Time spent in plausible segments faster than `movingKmh`. */
  movingS: number;
  avgPaceSPerKm: number | null;
  implausibleDistanceM: number;
  /** 0..1 */
  implausibleShare: number;
  /** Fixes on plausible segments, in order. Input for the public (trimmed) route. */
  routePoints: TrackPoint[];
  pointsTotal: number;
  pointsUsed: number;
  segments: Segment[];
}

const kmh = (mps: number) => mps * 3.6;

/** Drops inaccurate, out-of-window and duplicate fixes; sorts by time. */
export function usablePoints(input: GpsInput): TrackPoint[] {
  const rules = RULES.gps;
  const from = input.startedAt - rules.windowToleranceS * 1000;
  const to = input.endedAt + rules.windowToleranceS * 1000;
  const sorted = input.points
    .filter((p) => p.ts >= from && p.ts <= to)
    .filter((p) => p.accuracy !== null && p.accuracy <= rules.maxAccuracyM)
    .filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng))
    .sort((a, b) => a.ts - b.ts);
  const out: TrackPoint[] = [];
  for (const p of sorted) {
    const last = out[out.length - 1];
    if (!last || p.ts > last.ts) out.push(p);
  }
  return out;
}

/**
 * Keeps a fix once at least `minSegmentS` passed since the last kept one.
 * Both ends of a jump (> 200 m in < 5 s between two consecutive fixes) are
 * always kept, so the jump shows up as its own segment.
 */
function decimate(points: TrackPoint[]): TrackPoint[] {
  const { minSegmentS, jump } = RULES.gps;
  const forced = new Set<number>();
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!;
    const b = points[i]!;
    if (haversineM(a, b) > jump.distanceM && (b.ts - a.ts) / 1000 < jump.withinS) {
      forced.add(i - 1);
      forced.add(i);
    }
  }
  const first = points[0];
  if (!first) return [];
  const kept = [first];
  for (let i = 1; i < points.length; i++) {
    const p = points[i]!;
    const last = kept[kept.length - 1]!;
    if (forced.has(i) || p.ts - last.ts >= minSegmentS * 1000) kept.push(p);
  }
  const lastPoint = points[points.length - 1]!;
  if (kept[kept.length - 1] !== lastPoint) kept.push(lastPoint);
  return kept;
}

function classify(sport: GpsSport, from: TrackPoint, to: TrackPoint): Segment {
  const { jump, maxSegmentSpeedKmh } = RULES.gps;
  const distanceM = haversineM(from, to);
  const durationS = (to.ts - from.ts) / 1000;
  const speedKmh = kmh(distanceM / durationS);
  let kind: SegmentKind = 'ok';
  if (distanceM > jump.distanceM && durationS < jump.withinS) kind = 'jump';
  else if (speedKmh > maxSegmentSpeedKmh[sport]) kind = 'too_fast';
  return { from, to, distanceM, durationS, speedKmh, kind };
}

/** Longest stretch (seconds) of consecutive non-jump segments faster than `speedKmh`. */
function longestFastStretchS(segments: Segment[], speedKmh: number): number {
  let best = 0;
  let current = 0;
  for (const s of segments) {
    if (s.kind !== 'jump' && s.speedKmh > speedKmh) {
      current += s.durationS;
      best = Math.max(best, current);
    } else {
      current = 0;
    }
  }
  return best;
}

/** How often someone went from standstill to car speed within a few seconds. */
function stopAndGoCycles(sport: GpsSport, segments: Segment[]): number {
  const { stopKmh, goKmh, withinS } = RULES.gps.car.stopAndGo;
  let cycles = 0;
  let stoppedAt: number | null = null;
  for (const s of segments) {
    if (s.kind === 'jump') continue;
    if (s.speedKmh < stopKmh) {
      stoppedAt = s.to.ts;
    } else if (stoppedAt !== null && s.speedKmh >= goKmh[sport]) {
      if ((s.to.ts - stoppedAt) / 1000 <= withinS) cycles += 1;
      stoppedAt = null;
    }
  }
  return cycles;
}

/**
 * Checks a run, ride or hike. Pure function: the app uses it as a preview, the
 * server (step 5) runs the same code and its result is binding.
 */
export function verifyGpsActivity(input: GpsInput): GpsVerification {
  const rules = RULES.gps;
  const durationS = Math.max(0, Math.round((input.endedAt - input.startedAt) / 1000));
  const points = usablePoints(input);
  const kept = decimate(points);

  const segments: Segment[] = [];
  for (let i = 1; i < kept.length; i++) segments.push(classify(input.sport, kept[i - 1]!, kept[i]!));

  let distanceM = 0;
  let implausibleDistanceM = 0;
  let movingS = 0;
  const routePoints: TrackPoint[] = [];
  for (const s of segments) {
    if (s.kind === 'ok') {
      distanceM += s.distanceM;
      if (s.speedKmh >= rules.movingKmh) movingS += s.durationS;
      if (routePoints[routePoints.length - 1] !== s.from) routePoints.push(s.from);
      routePoints.push(s.to);
    } else {
      implausibleDistanceM += s.distanceM;
    }
  }
  const measured = distanceM + implausibleDistanceM;
  const implausibleShare = measured > 0 ? implausibleDistanceM / measured : 0;

  const reasons: RejectReason[] = [];
  if (input.points.some((p) => p.mocked)) {
    // Mock locations reject the activity immediately, nothing else matters.
    reasons.push({ code: 'mocked_location' });
  } else if (kept.length < 2) {
    reasons.push({ code: 'no_signal' });
  } else {
    const sustainedKmh = rules.car.sustainedKmh[input.sport];
    if (sustainedKmh !== null) {
      const fastS = longestFastStretchS(segments, sustainedKmh);
      if (fastS >= rules.car.minSustainedS) {
        reasons.push({ code: 'car_sustained', seconds: Math.round(fastS), kmh: sustainedKmh });
      }
    }
    const cycles = stopAndGoCycles(input.sport, segments);
    if (cycles >= rules.car.stopAndGo.minCycles) reasons.push({ code: 'car_stop_and_go', cycles });

    if (implausibleShare > rules.maxImplausibleShare) {
      reasons.push({
        code: 'implausible_share',
        sharePct: Math.round(implausibleShare * 100),
        maxPct: Math.round(rules.maxImplausibleShare * 100),
      });
    }

    // Running and hiking: distance OR time in motion; cycling: distance only.
    const min = rules.min[input.sport];
    const longEnough = distanceM >= min.distanceM || (min.movingS !== null && movingS >= min.movingS);
    if (!longEnough) {
      reasons.push({
        code: 'gps_too_short',
        distanceM: Math.round(distanceM),
        movingS: Math.round(movingS),
        minDistanceM: min.distanceM,
        minMovingS: min.movingS,
      });
    }
  }

  return {
    ok: reasons.length === 0,
    reasons,
    distanceM,
    durationS,
    movingS,
    avgPaceSPerKm: distanceM >= 100 ? durationS / (distanceM / 1000) : null,
    implausibleDistanceM,
    implausibleShare,
    routePoints,
    pointsTotal: input.points.length,
    pointsUsed: points.length,
    segments,
  };
}
