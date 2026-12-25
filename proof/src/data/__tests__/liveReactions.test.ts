import { describe, expect, it } from 'vitest';

import { DataStoreError } from '../DataStore';
import { LocalDataStore } from '../local/LocalDataStore';
import { memoryPhotoStore } from '../photos';
import { SEED_USER_IDS } from '../seed';
import { memoryStorage } from './memoryStorage';

const START = new Date('2026-12-10T12:00:00Z');
// Seed: Lena is friends with Jonas, Mia and Can; Can is no friend of Jonas or Mia; Sophie is a stranger to Lena.
const { lena, jonas, mia, can, sophie } = SEED_USER_IDS;

async function setup() {
  const photos = memoryPhotoStore();
  const store = new LocalDataStore(memoryStorage(), { clock: () => START, photos });
  await store.init();
  const as = (user: string) => store.signInAsTestUser(user);
  await as(lena);
  const posts = await store.getPostsOfUser(lena);
  const newest = posts[0]!;
  const publicRun = posts.find((p) => p.post.visibility === 'public')!;
  return { store, photos, as, newest, publicRun };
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

const selfieFiles = (photos: ReturnType<typeof memoryPhotoStore>) =>
  [...photos.files.keys()].filter((p) => p.startsWith('reactions/'));

describe('live reactions', () => {
  it('one selfie per friend and post; a retake replaces the file', async () => {
    const { store, photos, as, newest } = await setup();
    await as(jonas);
    const first = await store.setLiveReaction(newest.post.id, 'file:///selfie-1.jpg');
    expect(first.filter((r) => r.user.id === jonas)).toHaveLength(1);
    expect(first[0]).toMatchObject({ user: { id: jonas }, photoUrl: 'file:///selfie-1.jpg', canDelete: true });
    const second = await store.setLiveReaction(newest.post.id, 'file:///selfie-2.jpg');
    expect(second.filter((r) => r.user.id === jonas).map((r) => r.photoUrl)).toEqual(['file:///selfie-2.jpg']);
    expect(selfieFiles(photos)).toHaveLength(1);
    expect(selfieFiles(photos)[0]).toMatch(new RegExp(`^reactions/${jonas}/${newest.post.id}/[0-9a-f-]+\\.jpg$`));
  });

  it('shows only selfies of people I may see, like emojis', async () => {
    const { store, as, newest } = await setup();
    const owner = await store.getPost(newest.post.id);
    expect(owner?.liveReactions.map((r) => r.user.id).sort()).toEqual([jonas, mia].sort());
    expect(owner?.liveReactions.every((r) => r.canDelete)).toBe(true);
    await as(can);
    expect((await store.getPost(newest.post.id))?.liveReactions).toEqual([]);
    await as(mia);
    const forMia = await store.getPost(newest.post.id);
    expect(forMia?.liveReactions.find((r) => r.user.id === jonas)?.canDelete).toBe(false);
  });

  it('strangers cannot react live, even on a public post', async () => {
    const { store, as, publicRun } = await setup();
    await as(sophie);
    expect(await errorCode(store.setLiveReaction(publicRun.post.id, 'file:///s.jpg'))).toBe('notAllowed');
  });

  it('the author or the post owner removes a selfie', async () => {
    const { store, photos, as, newest } = await setup();
    await as(jonas);
    await store.setLiveReaction(newest.post.id, 'file:///selfie.jpg');
    await as(mia);
    expect(await errorCode(store.removeLiveReaction(newest.post.id, jonas))).toBe('notAllowed');
    await as(lena);
    const left = await store.removeLiveReaction(newest.post.id, jonas);
    expect(left.map((r) => r.user.id)).toEqual([mia]);
    expect(selfieFiles(photos)).toEqual([]);
  });

  it('goes with the account of the reactor and of the post owner', async () => {
    const { store, photos, as, newest } = await setup();
    await as(jonas);
    await store.setLiveReaction(newest.post.id, 'file:///selfie.jpg');
    await as(lena);
    await store.deleteAccount();
    expect(selfieFiles(photos)).toEqual([]);
    await as(mia);
    for (const item of await store.getFeed()) {
      expect(item.liveReactions.every((r) => r.user.id !== lena)).toBe(true);
    }
  });
});
