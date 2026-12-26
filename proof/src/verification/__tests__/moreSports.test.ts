import { describe, expect, it } from 'vitest';

import { GPS_SCENARIOS, TEMPELHOF_LOOP, simulateTrack } from '../../dev/testRoutes';
import { simulateWorkout } from '../../dev/testWorkouts';
import { pathLengthM } from '../geo';
import { verifyGpsActivity } from '../gps';
import { buildVenueByIdQuery, parseVenues, venueFitsSport } from '../osm';
import { newRecords, type RecordActivity } from '../records';
import { evaluateSubmission, parseActivitySubmission } from '../submission';
import type { TrackPoint } from '../types';

const NOW = Date.UTC(2026, 11, 10, 17, 0, 0);

function hike(points: TrackPoint[]) {
  return verifyGpsActivity({ sport: 'hike', points, startedAt: points[0]!.ts, endedAt: points[points.length - 1]!.ts });
}

const codes = (r: { reasons: { code: string }[] }) => r.reasons.map((x) => x.code);

describe('hiking (GPS)', () => {
  it('accepts a 6 km walk at 5 km/h', () => {
    const result = hike(GPS_SCENARIOS.hikeValid(NOW).points);
    expect(codes(result)).toEqual([]);
    expect(result.distanceM).toBeGreaterThan(pathLengthM(TEMPELHOF_LOOP) * 0.97);
  });

  it('rejects a bus ride in the middle (20 km/h for a minute is enough)', () => {
    const result = hike(GPS_SCENARIOS.hikeWithBus(NOW).points);
    expect(codes(result)).toContain('car_sustained');
    expect(result.reasons.find((r) => r.code === 'car_sustained')).toMatchObject({ kmh: 20 });
  });

  it('jogging faster than 15 km/h does not count as hiking', () => {
    const points = simulateTrack({ path: TEMPELHOF_LOOP, startTs: NOW, intervalS: 2, speedAt: () => 4.7, seed: 3 });
    const result = hike(points);
    expect(codes(result)).toContain('implausible_share');
  });

  it('needs 3 km or 20 min in motion', () => {
    // 15 min at 4 km/h: 1 km, too short either way.
    const points = simulateTrack({
      path: TEMPELHOF_LOOP,
      startTs: NOW,
      intervalS: 3,
      speedAt: () => 1.1,
      maxDurationS: 15 * 60,
      seed: 4,
    });
    const result = hike(points);
    expect(result.reasons).toEqual([
      expect.objectContaining({ code: 'gps_too_short', minDistanceM: 3000, minMovingS: 20 * 60 }),
    ]);
  });

  it('counts a short walk of 22 minutes', () => {
    // 22 min at a normal 4.7 km/h: about 1.8 km, enough because of the time in motion.
    const points = simulateTrack({
      path: TEMPELHOF_LOOP,
      startTs: NOW,
      intervalS: 3,
      speedAt: () => 1.3,
      maxDurationS: 22 * 60,
      seed: 4,
    });
    expect(hike(points).ok).toBe(true);
  });
});

describe('swimming (Health)', () => {
  it('takes the meters from the watch', () => {
    const workout = simulateWorkout('valid', NOW, 'swim');
    const v = evaluateSubmission({ source: 'health', sport: 'swim', workout }, NOW);
    expect(v.ok).toBe(true);
    expect(v.distanceM).toBe(1900);
    expect(v.avgHeartRateBpm).toBeGreaterThanOrEqual(90);
  });

  it('a gym workout never gets a distance', () => {
    const workout = { ...simulateWorkout('valid', NOW, 'gym'), distanceM: 5000 };
    expect(evaluateSubmission({ source: 'health', sport: 'gym', workout }, NOW).distanceM).toBeNull();
  });

  it('hand-entered swims do not count', () => {
    const workout = simulateWorkout('manual', NOW, 'swim');
    expect(codes(evaluateSubmission({ source: 'health', sport: 'swim', workout }, NOW))).toEqual(['manual_entry']);
  });

  it('the server parses swims, distance included, and refuses unknown sports', () => {
    const workout = simulateWorkout('valid', NOW, 'swim');
    const parsed = parseActivitySubmission(JSON.parse(JSON.stringify({ source: 'health', sport: 'swim', workout })));
    expect(parsed).toMatchObject({ ok: true, value: { sport: 'swim', workout: { distanceM: 1900 } } });
    expect(parseActivitySubmission({ source: 'health', sport: 'yoga', workout })).toMatchObject({ ok: false });
    expect(parseActivitySubmission({ source: 'gps', sport: 'swim', points: [] })).toMatchObject({ ok: false });
  });
});

describe('climbing (check-in)', () => {
  const hall = {
    type: 'way',
    id: 77,
    tags: { leisure: 'sports_centre', sport: 'climbing;bouldering', name: 'Boulderhalle' },
    geometry: [
      { lat: 52.5, lon: 13.4 },
      { lat: 52.5, lon: 13.401 },
      { lat: 52.501, lon: 13.401 },
      { lat: 52.501, lon: 13.4 },
    ],
  };

  it('reads all sport values of a place', () => {
    const [venue] = parseVenues({ elements: [hall] });
    expect(venue).toMatchObject({ osmId: 'way/77', sport: 'climbing', sports: ['climbing', 'bouldering'] });
  });

  it('only climbing and bouldering places count for climbing', () => {
    expect(venueFitsSport('climb', ['climbing'])).toBe(true);
    expect(venueFitsSport('climb', ['multi', 'bouldering'])).toBe(true);
    expect(venueFitsSport('climb', ['soccer'])).toBe(false);
    expect(venueFitsSport('climb', ['ice_climbing'])).toBe(false);
    expect(venueFitsSport('team', [])).toBe(true);
  });

  it('asks OpenStreetMap only for climbing places', () => {
    expect(buildVenueByIdQuery('way/77', 'climb')).toContain('["sport"~"climbing|bouldering"]');
    expect(buildVenueByIdQuery('way/77')).not.toContain('["sport"');
  });
});

describe('records for the new sports', () => {
  const a = (sport: RecordActivity['sport'], distanceM: number | null, durationS: number): RecordActivity => ({
    sport,
    distanceM,
    durationS,
    avgPaceSPerKm: null,
  });

  it('longest hike and swim by meters, longest climbing session by time', () => {
    expect(newRecords([a('hike', 5000, 7200)], a('hike', 8000, 3600))).toEqual(['longest_hike']);
    expect(newRecords([a('swim', 1500, 1800)], a('swim', 2000, 1700))).toEqual(['longest_swim']);
    expect(newRecords([a('climb', null, 5400)], a('climb', null, 6000))).toEqual(['longest_climb']);
    // Other sports are not compared.
    expect(newRecords([a('run', 20000, 7200)], a('hike', 8000, 3600))).toEqual([]);
  });
});
