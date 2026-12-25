import { describe, expect, it } from 'vitest';

import { GPS_SCENARIOS } from '@/dev/testRoutes';

import { LocalDataStore } from '../local/LocalDataStore';
import { memoryPhotoStore } from '../photos';
import { SEED_USER_IDS } from '../seed';
import type { PostVisibility } from '../types';
import { memoryStorage } from './memoryStorage';

// Seed: lena–jonas are friends; sophie is a stranger to lena.
const { lena, jonas, sophie } = SEED_USER_IDS;
const START = new Date('2026-12-10T12:00:00Z');

async function setup() {
  const store = new LocalDataStore(memoryStorage(), { clock: () => START, photos: memoryPhotoStore() });
  await store.init();
  const as = (userId: string) => store.signInAsTestUser(userId);
  return { store, as };
}

describe('personal bests', () => {
  it('the seed carries the records the server would have stamped', async () => {
    const { store, as } = await setup();
    await as(lena);
    const records = (await store.getPostsOfUser(jonas)).map((i) => [i.activity.distanceM, i.post.records]);
    // Jonas' newer ride is longer and faster than his first one.
    expect(records).toEqual([
      [32600, ['longest_ride', 'fastest_ride']],
      [21400, []],
    ]);
  });

  it('a new proof is stamped against all earlier ones, private ones included', async () => {
    const { store, as } = await setup();
    await as(lena);
    const post = async (visibility: PostVisibility) => {
      const activity = await store.submitActivity({ source: 'gps', ...GPS_SCENARIOS.runValid(START.getTime()) });
      return store.createPost({
        activityId: activity.id,
        photoBackUri: 'file:///b.jpg',
        photoFrontUri: 'file:///f.jpg',
        visibility,
      });
    };
    const first = await post('private');
    const second = await post('public');
    // Same test route twice: the second can be no record.
    expect(second.post.records).toEqual([]);
    expect(first.post.records.every((r) => r === 'longest_run' || r === 'fastest_run')).toBe(true);
  });

  it('bests follow visibility: mine all, a friend’s visible ones, a stranger’s public ones', async () => {
    const { store, as } = await setup();
    await as(lena);
    const mine = await store.getPersonalBests(lena);
    expect(mine.map((b) => [b.kind, b.value])).toEqual([
      ['longest_run', 10300],
      ['fastest_run', Math.round((26 * 60 + 40) / 5.1)],
    ]);

    await as(jonas);
    expect(await store.getPersonalBests(lena)).toEqual(mine);

    // Sophie sees only Lena's public 10.3 km run.
    await as(sophie);
    const seen = await store.getPersonalBests(lena);
    expect(seen.map((b) => b.kind)).toEqual(['longest_run', 'fastest_run']);
    expect(seen.every((b) => b.postId === mine[0]?.postId)).toBe(true);
  });
});
