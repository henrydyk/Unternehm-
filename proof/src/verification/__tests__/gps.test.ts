import { describe, expect, it } from 'vitest';

import { GPS_SCENARIOS, TEMPELHOF_LOOP, simulateTrack } from '../../dev/testRoutes';
import { offsetM, pathLengthM } from '../geo';
import { verifyGpsActivity } from '../gps';
import type { GpsSport } from '../rules';
import type { TrackPoint } from '../types';

const NOW = Date.UTC(2026, 11, 10, 17, 0, 0);

function verify(sport: GpsSport, points: TrackPoint[]) {
  return verifyGpsActivity({
    sport,
    points,
    startedAt: points[0]!.ts,
    endedAt: points[points.length - 1]!.ts,
  });
}

const codes = (r: { reasons: { code: string }[] }) => r.reasons.map((x) => x.code);

describe('verifyGpsActivity', () => {
  it('accepts a normal 6 km run', () => {
    const rec = GPS_SCENARIOS.runValid(NOW);
    const result = verify('run', rec.points);
    expect(codes(result)).toEqual([]);
    expect(result.ok).toBe(true);
    // Close to the true path length, GPS noise only adds a little.
    const truth = pathLengthM(TEMPELHOF_LOOP);
    expect(result.distanceM).toBeGreaterThan(truth * 0.97);
    expect(result.distanceM).toBeLessThan(truth * 1.05);
    expect(result.implausibleShare).toBe(0);
    // ~5:20/km
    expect(result.avgPaceSPerKm).toBeGreaterThan(290);
    expect(result.avgPaceSPerKm).toBeLessThan(350);
    expect(rec.endedAt).toBe(NOW - 60_000);
  });

  it('accepts a normal 12 km ride', () => {
    const result = verify('ride', GPS_SCENARIOS.rideValid(NOW).points);
    expect(codes(result)).toEqual([]);
    expect(result.distanceM).toBeGreaterThan(11_500);
  });

  it('rejects a run that contains a car ride (sustained > 30 km/h)', () => {
    const result = verify('run', GPS_SCENARIOS.runWithCar(NOW).points);
    expect(result.ok).toBe(false);
    expect(codes(result)).toContain('car_sustained');
    // The car part does not count as distance.
    expect(result.implausibleDistanceM).toBeGreaterThan(3000);
  });

  it('rejects a "ride" with a stop-and-go car pattern', () => {
    const result = verify('ride', GPS_SCENARIOS.rideStopAndGo(NOW).points);
    expect(result.ok).toBe(false);
    expect(codes(result)).toContain('car_stop_and_go');
  });

  it('does not see stop-and-go in a normal ride with traffic lights', () => {
    // 25 km/h with 20 s stops every 2 minutes, accelerating like a cyclist.
    const points = simulateTrack({
      path: TEMPELHOF_LOOP,
      laps: 2,
      startTs: NOW - 3_600_000,
      intervalS: 1,
      speedAt: (t) => {
        const c = t % 120;
        if (c < 20) return 0;
        return Math.min(7, (c - 20) * 0.8);
      },
      seed: 5,
    });
    const result = verify('ride', points);
    expect(codes(result)).toEqual([]);
  });

  it('excludes a single GPS spike from the distance but still accepts the run', () => {
    const points = GPS_SCENARIOS.runValid(NOW).points;
    const clean = verify('run', points);
    const spiked = points.map((p, i) => (i === 500 ? { ...p, ...offsetM(p, 250, 0) } : p));
    const result = verify('run', spiked);
    expect(result.ok).toBe(true);
    expect(result.segments.filter((s) => s.kind === 'jump')).toHaveLength(2);
    expect(result.implausibleDistanceM).toBeGreaterThan(480);
    // The spike adds nothing to the counted distance.
    expect(Math.abs(result.distanceM - clean.distanceM)).toBeLessThan(30);
  });

  it('rejects a run where the GPS jumps 1.5 km away and back', () => {
    const result = verify('run', GPS_SCENARIOS.runWithJump(NOW).points);
    expect(result.ok).toBe(false);
    expect(codes(result)).toEqual(['implausible_share']);
    expect(result.segments.some((s) => s.kind === 'jump')).toBe(true);
  });

  it('rejects mock locations immediately', () => {
    const result = verify('run', GPS_SCENARIOS.runMocked(NOW).points);
    expect(result.ok).toBe(false);
    expect(codes(result)).toEqual(['mocked_location']);
  });

  it('rejects a single mocked fix in an otherwise good run', () => {
    const points = GPS_SCENARIOS.runValid(NOW).points.map((p, i) => (i === 42 ? { ...p, mocked: true } : p));
    expect(codes(verify('run', points))).toEqual(['mocked_location']);
  });

  it('rejects a run that is too short (1.2 km in 6 min)', () => {
    const result = verify('run', GPS_SCENARIOS.runTooShort(NOW).points);
    expect(result.ok).toBe(false);
    expect(result.reasons).toEqual([
      expect.objectContaining({ code: 'gps_too_short', minDistanceM: 2000, minMovingS: 900 }),
    ]);
  });

  it('accepts a slow run under 2 km if it lasts 15 minutes in motion', () => {
    const points = simulateTrack({
      path: TEMPELHOF_LOOP,
      startTs: NOW - 3_600_000,
      intervalS: 2,
      speedAt: () => 1.9, // ~7 km/h
      maxDurationS: 16 * 60,
      seed: 3,
    });
    const result = verify('run', points);
    expect(result.distanceM).toBeLessThan(2000);
    expect(result.movingS).toBeGreaterThan(15 * 60);
    expect(result.ok).toBe(true);
  });

  it('does not count standing still as running time', () => {
    const points = simulateTrack({
      path: TEMPELHOF_LOOP,
      startTs: NOW - 3_600_000,
      intervalS: 2,
      speedAt: () => 0,
      maxDurationS: 20 * 60,
      noiseM: 1,
      seed: 4,
    });
    const result = verify('run', points);
    expect(codes(result)).toEqual(['gps_too_short']);
  });

  it('rejects a ride under 5 km', () => {
    const points = simulateTrack({
      path: TEMPELHOF_LOOP,
      startTs: NOW - 3_600_000,
      intervalS: 2,
      speedAt: () => 6,
      distanceM: 4000,
      seed: 6,
    });
    expect(codes(verify('ride', points))).toEqual(['gps_too_short']);
  });

  it('counts a ride under 5 km after 20 minutes in motion', () => {
    // 22 min at 12 km/h: about 4.4 km.
    const points = simulateTrack({
      path: TEMPELHOF_LOOP,
      startTs: NOW - 3_600_000,
      intervalS: 2,
      speedAt: () => 3.33,
      maxDurationS: 22 * 60,
      seed: 6,
    });
    const result = verify('ride', points);
    expect(result.distanceM).toBeLessThan(5000);
    expect(result.ok).toBe(true);
  });

  it('drops fixes with accuracy worse than 30 m', () => {
    const points = GPS_SCENARIOS.runValid(NOW).points.map((p) => ({ ...p, accuracy: 65 }));
    const result = verify('run', points);
    expect(result.pointsUsed).toBe(0);
    expect(codes(result)).toEqual(['no_signal']);
  });

  it('ignores fixes from outside the activity time', () => {
    const rec = GPS_SCENARIOS.runValid(NOW);
    const old = rec.points.map((p) => ({ ...p, ts: p.ts - 86_400_000 }));
    const result = verifyGpsActivity({
      sport: 'run',
      points: [...old, ...rec.points],
      startedAt: rec.startedAt,
      endedAt: rec.endedAt,
    });
    expect(result.pointsUsed).toBe(rec.points.length);
    expect(result.ok).toBe(true);
  });
});
