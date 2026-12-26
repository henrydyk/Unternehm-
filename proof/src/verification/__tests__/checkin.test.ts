import { describe, expect, it } from 'vitest';

import { CHECKIN_SCENARIOS, TEST_PITCH } from '../../dev/testRoutes';
import { checkPing, verifyCheckin } from '../checkin';
import { offsetM } from '../geo';
import type { TrackPoint } from '../types';

const NOW = Date.UTC(2026, 11, 10, 19, 0, 0);
const CENTER = { lat: 52.4855, lng: 13.417 };
// The test pitch is ~81 m wide (east-west): its east edge is ~40.7 m from the center.
const EAST_EDGE_M = 40.7;

function ping(northM: number, eastM: number, ts: number, accuracy = 10): TrackPoint {
  const p = offsetM(CENTER, northM, eastM);
  return { ...p, ts, accuracy, speed: null, mocked: false };
}

describe('checkPing', () => {
  it('counts fixes on the pitch', () => {
    expect(checkPing(ping(0, 0, NOW), TEST_PITCH.polygon).inside).toBe(true);
  });

  it('allows 30 m tolerance around the pitch', () => {
    expect(checkPing(ping(0, EAST_EDGE_M + 25, NOW), TEST_PITCH.polygon).inside).toBe(true);
    const out = checkPing(ping(0, EAST_EDGE_M + 40, NOW), TEST_PITCH.polygon);
    expect(out.inside).toBe(false);
    expect(out.distanceM).toBeCloseTo(40, 0);
  });

  it('does not trust very inaccurate fixes', () => {
    const result = checkPing(ping(0, 0, NOW, 120), TEST_PITCH.polygon);
    expect(result.inaccurate).toBe(true);
    expect(result.inside).toBe(false);
  });
});

describe('verifyCheckin', () => {
  const codes = (r: { reasons: { code: string }[] }) => r.reasons.map((x) => x.code);

  it('accepts 85 minutes on the pitch', () => {
    const rec = CHECKIN_SCENARIOS.teamValid(NOW);
    const result = verifyCheckin({ ...rec, venue: rec.venue.polygon });
    expect(codes(result)).toEqual([]);
    expect(result.durationS).toBe(85 * 60);
    expect(result.expectedPings).toBe(29);
    expect(result.insideShare).toBe(1);
  });

  it('rejects a check-in from outside the pitch', () => {
    const rec = CHECKIN_SCENARIOS.teamOutside(NOW);
    const result = verifyCheckin({ ...rec, venue: rec.venue.polygon });
    expect(result.ok).toBe(false);
    expect(codes(result)).toEqual(['checkin_outside', 'inside_share_low']);
    const outside = result.reasons[0];
    expect(outside?.code === 'checkin_outside' && outside.distanceM).toBeGreaterThan(100);
  });

  it('rejects when you leave the pitch early', () => {
    const rec = CHECKIN_SCENARIOS.teamLeftEarly(NOW);
    const result = verifyCheckin({ ...rec, venue: rec.venue.polygon });
    expect(codes(result)).toEqual(['inside_share_low']);
    expect(result.insideShare).toBeLessThan(0.5);
  });

  it('rejects sessions under 20 minutes', () => {
    const startedAt = NOW - 15 * 60_000;
    const pings = [0, 3, 6, 9, 12, 15].map((m) => ping(0, 0, startedAt + m * 60_000));
    const result = verifyCheckin({ venue: TEST_PITCH.polygon, pings, startedAt, endedAt: NOW });
    expect(codes(result)).toEqual(['session_too_short']);
  });

  it('accepts a short session of 21 minutes on the pitch', () => {
    const startedAt = NOW - 21 * 60_000;
    const pings = [0, 3, 6, 9, 12, 15, 18, 21].map((m) => ping(0, 0, startedAt + m * 60_000));
    const result = verifyCheckin({ venue: TEST_PITCH.polygon, pings, startedAt, endedAt: NOW });
    expect(result.ok).toBe(true);
  });

  it('counts missing queries against you (app closed in between)', () => {
    const startedAt = NOW - 60 * 60_000;
    // Only check-in and the last query: the phone was away in between.
    const pings = [ping(0, 0, startedAt), ping(0, 0, NOW)];
    const result = verifyCheckin({ venue: TEST_PITCH.polygon, pings, startedAt, endedAt: NOW });
    expect(result.expectedPings).toBe(21);
    expect(codes(result)).toEqual(['inside_share_low']);
  });

  it('does not let extra queries make up for missing ones', () => {
    const startedAt = NOW - 60 * 60_000;
    const pings = Array.from({ length: 40 }, (_, i) => ping(0, 0, startedAt + i * 10_000));
    const result = verifyCheckin({ venue: TEST_PITCH.polygon, pings, startedAt, endedAt: NOW });
    expect(result.countedPings).toBe(3);
    expect(result.ok).toBe(false);
  });

  it('rejects mock locations', () => {
    const rec = CHECKIN_SCENARIOS.teamValid(NOW);
    const pings = rec.pings.map((p, i) => (i === 3 ? { ...p, mocked: true } : p));
    const result = verifyCheckin({ ...rec, venue: rec.venue.polygon, pings });
    expect(codes(result)).toEqual(['mocked_location']);
  });

  it('needs at least one query', () => {
    const result = verifyCheckin({ venue: TEST_PITCH.polygon, pings: [], startedAt: NOW - 3_600_000, endedAt: NOW });
    expect(codes(result)).toEqual(['no_signal']);
  });
});
