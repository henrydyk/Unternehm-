import { describe, expect, it } from 'vitest';

import { GPS_SCENARIOS } from '@/dev/testRoutes';

import { DataStoreError } from '../DataStore';
import { LocalDataStore } from '../local/LocalDataStore';
import { memoryPhotoStore } from '../photos';
import { SEED_USER_IDS } from '../seed';
import { memoryStorage } from './memoryStorage';

const START = new Date('2026-12-10T12:00:00Z');
const { lena, mia, sophie } = SEED_USER_IDS;
const PHOTOS = { photoBackUri: 'file:///cache/back.jpg', photoFrontUri: 'file:///cache/front.jpg', visibility: 'friends' } as const;

async function setup(userId: string | null = lena) {
  let nowMs = START.getTime();
  const photos = memoryPhotoStore();
  const store = new LocalDataStore(memoryStorage(), { clock: () => new Date(nowMs), photos });
  await store.init();
  if (userId) await store.signInAsTestUser(userId);
  const run = async (scenario: keyof typeof GPS_SCENARIOS = 'runValid') =>
    store.submitActivity({ source: 'gps', ...GPS_SCENARIOS[scenario](nowMs) });
  return {
    store,
    photos,
    run,
    advanceMinutes: (m: number) => {
      nowMs += m * 60_000;
    },
  };
}

async function errorCode(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
  } catch (e) {
    if (e instanceof DataStoreError) return e.code;
    throw e;
  }
  return 'no error';
}

describe('createPost', () => {
  it('posts a verified run: photos stored per user and post, first in the feed, with the short route', async () => {
    const { store, photos, run } = await setup();
    const activity = await run();
    const item = await store.createPost({ activityId: activity.id, ...PHOTOS });

    expect(item.post).toMatchObject({
      activityId: activity.id,
      userId: lena,
      photoBackPath: `${lena}/${item.post.id}/back.jpg`,
      photoFrontPath: `${lena}/${item.post.id}/front.jpg`,
      createdAt: START.toISOString(),
    });
    expect(photos.files.get(item.post.photoBackPath)).toBe(PHOTOS.photoBackUri);
    expect(item.photos).toEqual({ back: PHOTOS.photoBackUri, front: PHOTOS.photoFrontUri });
    expect(item.route?.length).toBeGreaterThan(10);

    const feed = await store.getFeed();
    expect(feed[0]?.post.id).toBe(item.post.id);
    expect(await store.getPostOfActivity(activity.id)).toEqual(item);
  });

  it('starts the streak of a new user at 1', async () => {
    const { store, run } = await setup(null);
    await store.createProfile({ username: 'tim.test', birthdate: '2000-03-15', favoriteSports: ['run'] });
    const activity = await run();
    await store.createPost({ activityId: activity.id, ...PHOTOS });
    expect(await store.getMyProfile()).toMatchObject({ streakCurrent: 1, streakBest: 1, lastProofDate: '2026-12-10' });
  });

  it('allows posting until 1 h after verification, not later', async () => {
    const a = await setup();
    const first = await a.run();
    a.advanceMinutes(60);
    await expect(a.store.createPost({ activityId: first.id, ...PHOTOS })).resolves.toBeTruthy();

    const b = await setup();
    const late = await b.run();
    b.advanceMinutes(61);
    expect(await errorCode(b.store.createPost({ activityId: late.id, ...PHOTOS }))).toBe('postWindowClosed');
    expect(b.photos.files.size).toBe(0);
  });

  it('refuses rejected activities', async () => {
    const { store, run } = await setup();
    const activity = await run('runWithCar');
    expect(await errorCode(store.createPost({ activityId: activity.id, ...PHOTOS }))).toBe('notVerified');
  });

  it('allows exactly one post per activity, even on a double tap', async () => {
    const { store, photos, run } = await setup();
    const activity = await run();
    const results = await Promise.allSettled([
      store.createPost({ activityId: activity.id, ...PHOTOS }),
      store.createPost({ activityId: activity.id, ...PHOTOS }),
    ]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    const failed = results.find((r) => r.status === 'rejected');
    expect((failed as PromiseRejectedResult).reason).toMatchObject({ code: 'alreadyPosted' });
    expect(photos.files.size).toBe(2); // the losing attempt left no files behind
    expect(await errorCode(store.createPost({ activityId: activity.id, ...PHOTOS }))).toBe('alreadyPosted');
  });

  it("never posts someone else's activity", async () => {
    const { store, run } = await setup(lena);
    const activity = await run();
    await store.signInAsTestUser(mia); // friend: may see it, may not post it
    expect(await errorCode(store.createPost({ activityId: activity.id, ...PHOTOS }))).toBe('notAllowed');
    await store.signInAsTestUser(sophie); // not a friend: does not even see it
    expect(await errorCode(store.createPost({ activityId: activity.id, ...PHOTOS }))).toBe('notFound');
  });

  it('keeps dev placeholder photos as they are (no files)', async () => {
    const { store, photos, run } = await setup();
    const activity = await run();
    const item = await store.createPost({
      activityId: activity.id,
      photoBackUri: 'seed://dev/run/0/back',
      photoFrontUri: 'seed://dev/run/0/front',
      visibility: 'friends',
    });
    expect(item.photos.back).toBe('seed://dev/run/0/back');
    expect(photos.files.size).toBe(0);
  });
});

describe('getPublicRoute and getPostOfActivity', () => {
  it('returns the trimmed route to the owner, and to friends once posted for them', async () => {
    const { store, run } = await setup(lena);
    const activity = await run();
    const route = await store.getPublicRoute(activity.id);
    expect(route?.length).toBeGreaterThan(10);

    await store.signInAsTestUser(mia);
    expect(await store.getPublicRoute(activity.id)).toBeNull();
    await store.signInAsTestUser(lena);
    await store.createPost({ activityId: activity.id, ...PHOTOS });

    await store.signInAsTestUser(mia);
    expect(await store.getPublicRoute(activity.id)).toEqual(route);
    await store.signInAsTestUser(sophie);
    expect(await store.getPublicRoute(activity.id)).toBeNull();
  });

  it('has no route for rejected or short activities', async () => {
    const { store, run } = await setup();
    expect(await store.getPublicRoute((await run('runWithCar')).id)).toBeNull();
    expect(await store.getPublicRoute((await run('runTooShort')).id)).toBeNull();
  });

  it('hides posts from non-friends', async () => {
    const { store, run } = await setup(lena);
    const activity = await run();
    await store.createPost({ activityId: activity.id, ...PHOTOS });
    await store.signInAsTestUser(sophie);
    expect(await store.getPostOfActivity(activity.id)).toBeNull();
  });
});
