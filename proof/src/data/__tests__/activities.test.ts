import { describe, expect, it } from 'vitest';

import { CHECKIN_SCENARIOS, GPS_SCENARIOS, TEST_PITCH } from '@/dev/testRoutes';
import { haversineM } from '@/verification/geo';

import type { ActivitySubmission } from '../DataStore';
import { LocalDataStore } from '../local/LocalDataStore';
import { SEED_USER_IDS } from '../seed';
import type { Database, HealthWorkout } from '../types';
import { memoryStorage } from './memoryStorage';

const START = new Date('2026-12-10T12:00:00Z');
const DAY = 86_400_000;
const { lena, sophie, mia } = SEED_USER_IDS;

async function setup(userId: string = lena) {
  let nowMs = START.getTime();
  const storage = memoryStorage();
  const store = new LocalDataStore(storage, { clock: () => new Date(nowMs) });
  await store.init();
  await store.signInAsTestUser(userId);
  const db = () => JSON.parse(storage.data.get('proof:db:v1')!) as Database;
  const advanceDays = (days: number) => {
    nowMs += days * DAY;
  };
  return { store, storage, db, advanceDays, now: () => nowMs };
}

function gpsSubmission(rec: ReturnType<(typeof GPS_SCENARIOS)['runValid']>): ActivitySubmission {
  return { source: 'gps', sport: rec.sport, startedAt: rec.startedAt, endedAt: rec.endedAt, points: rec.points };
}

describe('submitActivity (GPS)', () => {
  it('stores a verified run with stats, raw fixes and a trimmed public route', async () => {
    const { store, db, now } = await setup();
    const rec = GPS_SCENARIOS.runValid(now());
    const activity = await store.submitActivity(gpsSubmission(rec));

    expect(activity).toMatchObject({ userId: lena, sport: 'run', source: 'gps', status: 'verified', rejectReasons: [] });
    expect(activity.verifiedAt).toBe(START.toISOString());
    expect(activity.distanceM).toBeGreaterThan(5900);
    expect(activity.avgPaceSPerKm).toBeGreaterThan(290);

    const saved = db();
    const raw = saved.tracksRaw.find((t) => t.activityId === activity.id)!;
    expect(raw.points).toHaveLength(rec.points.length);
    expect(new Date(raw.expiresAt).getTime() - START.getTime()).toBe(7 * DAY);

    const route = saved.tracksPublic.find((t) => t.activityId === activity.id)!.polyline;
    // Neither end of the public route is near the real start/end.
    expect(haversineM(rec.points[0]!, route[0]!)).toBeGreaterThan(250);
    expect(haversineM(rec.points[rec.points.length - 1]!, route[route.length - 1]!)).toBeGreaterThan(250);
    // Public route has no timestamps or accuracy, only coordinates.
    expect(Object.keys(route[0]!).sort()).toEqual(['lat', 'lng']);

    expect(await store.getActivity(activity.id)).toEqual(activity);
  });

  it('stores rejected activities with their reasons, but no public route', async () => {
    const { store, db, now } = await setup();
    const activity = await store.submitActivity(gpsSubmission(GPS_SCENARIOS.runMocked(now())));
    expect(activity.status).toBe('rejected');
    expect(activity.verifiedAt).toBeNull();
    expect(activity.rejectReasons).toEqual([{ code: 'mocked_location' }]);
    expect(db().tracksPublic.some((t) => t.activityId === activity.id)).toBe(false);
  });

  it('deletes raw fixes after 7 days, keeps the activity', async () => {
    const { store, storage, db, advanceDays, now } = await setup();
    const activity = await store.submitActivity(gpsSubmission(GPS_SCENARIOS.runValid(now())));

    advanceDays(6.9);
    const reopened = new LocalDataStore(storage, { clock: () => new Date(now()) });
    await reopened.init();
    expect(db().tracksRaw.some((t) => t.activityId === activity.id)).toBe(true);

    advanceDays(0.2);
    const later = new LocalDataStore(storage, { clock: () => new Date(now()) });
    await later.init();
    const saved = db();
    expect(saved.tracksRaw.some((t) => t.activityId === activity.id)).toBe(false);
    expect(saved.activities.some((a) => a.id === activity.id)).toBe(true);
    expect(saved.tracksPublic.some((t) => t.activityId === activity.id)).toBe(true);
  });

  it('shows the activity to friends only through a friends post, never to strangers', async () => {
    const { store, storage, now } = await setup(lena);
    const activity = await store.submitActivity(gpsSubmission(GPS_SCENARIOS.runValid(now())));
    const as = async (userId: string) => {
      const other = new LocalDataStore(storage, { clock: () => new Date(now()) });
      await other.init();
      await other.signInAsTestUser(userId);
      return other;
    };
    expect(await (await as(mia)).getActivity(activity.id)).toBeNull();

    await store.signInAsTestUser(lena);
    await store.createPost({
      activityId: activity.id,
      photoBackUri: 'seed://lena/run/0/back',
      photoFrontUri: 'seed://lena/run/0/front',
      visibility: 'friends',
    });
    expect(await (await as(mia)).getActivity(activity.id)).not.toBeNull();
    expect(await (await as(sophie)).getActivity(activity.id)).toBeNull();
  });

  it('removes activities and raw fixes when the account is deleted', async () => {
    const { store, db, now } = await setup();
    const activity = await store.submitActivity(gpsSubmission(GPS_SCENARIOS.runValid(now())));
    await store.deleteAccount();
    const saved = db();
    expect(saved.activities.some((a) => a.id === activity.id)).toBe(false);
    expect(saved.tracksRaw.some((t) => t.activityId === activity.id)).toBe(false);
    expect(saved.tracksPublic.some((t) => t.activityId === activity.id)).toBe(false);
  });
});

describe('submitActivity (health)', () => {
  it('stores heart rate and energy of a verified gym workout', async () => {
    const { store, now } = await setup();
    const endedAt = now() - 15 * 60_000;
    const startedAt = endedAt - 55 * 60_000;
    const workout: HealthWorkout = {
      id: 'hk-1',
      startedAt,
      endedAt,
      userEntered: false,
      heartRate: Array.from({ length: 60 }, (_, i) => ({ ts: startedAt + i * 55_000, bpm: 110 + (i % 20) })),
      activeEnergyKcal: 380,
      sourceName: 'Apple Watch',
    };
    const activity = await store.submitActivity({ source: 'health', sport: 'gym', workout });
    expect(activity).toMatchObject({
      sport: 'gym',
      source: 'health',
      status: 'verified',
      durationS: 55 * 60,
      avgHeartRateBpm: 120,
      activeEnergyKcal: 380,
      distanceM: null,
    });
  });
});

describe('submitActivity (check-in)', () => {
  it('stores the venue once per OSM object and verifies the session', async () => {
    const { store, db, now } = await setup();
    const rec = CHECKIN_SCENARIOS.teamValid(now());
    const submission: ActivitySubmission = {
      source: 'checkin',
      sport: 'team',
      venue: TEST_PITCH,
      startedAt: rec.startedAt,
      endedAt: rec.endedAt,
      pings: rec.pings,
    };
    const first = await store.submitActivity(submission);
    const second = await store.submitActivity(submission);

    expect(first.status).toBe('verified');
    expect(first.durationS).toBe(85 * 60);
    expect(first.venueId).not.toBeNull();
    expect(second.venueId).toBe(first.venueId);
    expect(db().venues.filter((v) => v.osmId === TEST_PITCH.osmId)).toHaveLength(1);
  });

  it('rejects a check-in from outside', async () => {
    const { store, now } = await setup();
    const rec = CHECKIN_SCENARIOS.teamOutside(now());
    const activity = await store.submitActivity({
      source: 'checkin',
      sport: 'team',
      venue: TEST_PITCH,
      startedAt: rec.startedAt,
      endedAt: rec.endedAt,
      pings: rec.pings,
    });
    expect(activity.status).toBe('rejected');
    expect(activity.rejectReasons.map((r) => r.code)).toContain('checkin_outside');
  });
});
