import { describe, expect, it } from 'vitest';

import { CHECKIN_SCENARIOS, GPS_SCENARIOS, TEST_PITCH } from '../../dev/testRoutes';
import { offsetM } from '../geo';
import { evaluateSubmission, parseActivitySubmission, SUBMISSION_LIMITS, type ActivitySubmission } from '../submission';
import type { HealthWorkout, LngLatRing } from '../types';

const NOW = Date.UTC(2026, 11, 10, 18, 0, 0);
const MIN = 60_000;
const codes = (r: { reasons: { code: string }[] }) => r.reasons.map((x) => x.code);

type GpsSubmission = Extract<ActivitySubmission, { source: 'gps' }>;

function gps(now = NOW): GpsSubmission {
  const { sport, startedAt, endedAt, points } = GPS_SCENARIOS.runValid(now);
  return { source: 'gps', sport, startedAt, endedAt, points };
}

function checkin(now = NOW): Extract<ActivitySubmission, { source: 'checkin' }> {
  const { venue, startedAt, endedAt, pings } = CHECKIN_SCENARIOS.teamValid(now);
  return { source: 'checkin', sport: 'team', venue, startedAt, endedAt, pings };
}

function workout(endedAt = NOW - 10 * MIN): HealthWorkout {
  const startedAt = endedAt - 50 * MIN;
  const heartRate = [];
  for (let ts = startedAt; ts <= endedAt; ts += 60_000) heartRate.push({ ts, bpm: 125 });
  return { id: 'w1', startedAt, endedAt, userEntered: false, heartRate, activeEnergyKcal: 380.6, sourceName: 'Watch' };
}

/** A pitch far away from the test pitch. */
function elsewhere(): LngLatRing {
  return TEST_PITCH.polygon.map(([lng, lat]) => {
    const moved = offsetM({ lat, lng }, 0, 3000);
    return [moved.lng, moved.lat];
  });
}

describe('evaluateSubmission', () => {
  it('verifies a valid run with rounded stats and a trimmed route', () => {
    const input = gps();
    const v = evaluateSubmission(input, NOW);
    expect(v.ok).toBe(true);
    expect(v.reasons).toEqual([]);
    expect(Number.isInteger(v.distanceM)).toBe(true);
    expect(v.distanceM!).toBeGreaterThan(5000);
    expect(Number.isInteger(v.avgPaceSPerKm)).toBe(true);
    expect(v.rawFixes).toBe(input.points);
    expect(v.route!.length).toBeGreaterThan(10);
  });

  it('rejects activities that end in the future of the judge', () => {
    const v = evaluateSubmission(gps(NOW + 30 * MIN), NOW);
    expect(v.ok).toBe(false);
    expect(codes(v)).toEqual(['time_mismatch']);
    expect(v.route).toBeNull();
  });

  it('allows a phone clock a few minutes ahead', () => {
    expect(evaluateSubmission(gps(NOW + 3 * MIN), NOW).ok).toBe(true);
  });

  it('rejects activities that ended more than a day ago', () => {
    expect(codes(evaluateSubmission(gps(NOW - 25 * 60 * MIN), NOW))).toEqual(['time_mismatch']);
    expect(evaluateSubmission(gps(NOW - 20 * 60 * MIN), NOW).ok).toBe(true);
  });

  it('judges workouts with their own age rule', () => {
    const fresh = evaluateSubmission({ source: 'health', sport: 'gym', workout: workout() }, NOW);
    expect(fresh).toMatchObject({ ok: true, avgHeartRateBpm: 125, activeEnergyKcal: 381, rawFixes: null });
    const old = evaluateSubmission({ source: 'health', sport: 'gym', workout: workout(NOW - 30 * 60 * MIN) }, NOW);
    expect(codes(old)).toEqual(['workout_too_old']);
    const future = evaluateSubmission({ source: 'health', sport: 'gym', workout: workout(NOW + 60 * MIN) }, NOW);
    expect(codes(future)).toContain('time_mismatch');
  });

  it("uses the judge's pitch polygon, not the phone's", () => {
    const input = checkin();
    expect(evaluateSubmission(input, NOW).ok).toBe(true);
    expect(evaluateSubmission(input, NOW, TEST_PITCH.polygon).ok).toBe(true);
    const moved = evaluateSubmission(input, NOW, elsewhere());
    expect(moved.ok).toBe(false);
    expect(codes(moved)).toContain('checkin_outside');
    expect(moved.rawFixes).toBe(input.pings);
  });

  it('rejects pitches OpenStreetMap does not know', () => {
    const unknown = evaluateSubmission(checkin(), NOW, null);
    expect(codes(unknown)).toEqual(['venue_unknown']);
    expect(unknown.durationS).toBe(85 * 60);
  });
});

describe('parseActivitySubmission', () => {
  const roundTrip = (input: ActivitySubmission) => parseActivitySubmission(JSON.parse(JSON.stringify(input)));

  it('accepts what the app sends', () => {
    for (const input of [gps(), checkin(), { source: 'health', sport: 'gym', workout: workout() } as const]) {
      const parsed = roundTrip(input);
      expect(parsed).toEqual({ ok: true, value: input });
    }
  });

  it('drops unknown fields', () => {
    const parsed = parseActivitySubmission({ ...gps(), status: 'verified', userId: 'someone-else' });
    expect(parsed.ok).toBe(true);
    expect(parsed.ok && Object.keys(parsed.value).sort()).toEqual(['endedAt', 'points', 'source', 'sport', 'startedAt']);
  });

  it('rejects broken input with a path', () => {
    const bad = (json: unknown) => {
      const parsed = parseActivitySubmission(json);
      return parsed.ok ? null : parsed.error;
    };
    expect(bad(null)).toMatch(/^body/);
    expect(bad({ source: 'teleport' })).toMatch(/^source/);
    expect(bad({ ...gps(), sport: 'gym' })).toMatch(/^sport/);
    const input = gps();
    expect(bad({ ...input, endedAt: input.startedAt - 1 })).toMatch(/^endedAt/);
    expect(bad({ ...input, points: [{ ...input.points[0], lat: 91 }] })).toMatch(/^points\[0\]\.lat/);
    expect(bad({ ...input, points: [{ ...input.points[0], mocked: 'no' }] })).toMatch(/^points\[0\]\.mocked/);
    expect(bad({ ...input, points: [{ ...input.points[0], ts: '2026' }] })).toMatch(/^points\[0\]\.ts/);
    expect(bad({ ...checkin(), venue: { ...checkin().venue, osmId: 'node/1' } })).toMatch(/^venue\.osmId/);
    expect(bad({ ...checkin(), venue: { ...checkin().venue, polygon: [[1, 2]] } })).toMatch(/^venue\.polygon/);
  });

  it('limits sizes', () => {
    const input = gps();
    const tooMany = Array.from({ length: SUBMISSION_LIMITS.maxTrackPoints + 1 }, () => input.points[0]);
    expect(parseActivitySubmission({ ...input, points: tooMany }).ok).toBe(false);
    const tooLong = { ...input, startedAt: input.endedAt - (SUBMISSION_LIMITS.maxDurationS + 1) * 1000 };
    expect(parseActivitySubmission(tooLong).ok).toBe(false);
  });
});
