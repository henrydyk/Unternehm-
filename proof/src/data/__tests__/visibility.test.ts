import { describe, expect, it } from 'vitest';

import { GPS_SCENARIOS } from '@/dev/testRoutes';

import { DataStoreError } from '../DataStore';
import { LocalDataStore } from '../local/LocalDataStore';
import { memoryPhotoStore } from '../photos';
import { SEED_USER_IDS } from '../seed';
import type { PostVisibility } from '../types';
import { memoryStorage } from './memoryStorage';

// Seed: lena–jonas, lena–mia and lena–can are friends; sophie only asked lena.
const { lena, jonas, mia, can, sophie } = SEED_USER_IDS;
const START = new Date('2026-12-10T12:00:00Z');

async function setup() {
  const storage = memoryStorage();
  const store = new LocalDataStore(storage, { clock: () => START, photos: memoryPhotoStore() });
  await store.init();
  const as = (userId: string) => store.signInAsTestUser(userId);
  /** Lena posts a verified run with the given visibility. */
  const lenaPosts = async (visibility: PostVisibility) => {
    await as(lena);
    const activity = await store.submitActivity({ source: 'gps', ...GPS_SCENARIOS.runValid(START.getTime()) });
    const item = await store.createPost({
      activityId: activity.id,
      photoBackUri: 'file:///b.jpg',
      photoFrontUri: 'file:///f.jpg',
      visibility,
    });
    return item.post;
  };
  return { store, storage, as, lenaPosts };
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

describe('post visibility', () => {
  it('public: friends see it in the feed, strangers only on the profile', async () => {
    const { store, as, lenaPosts } = await setup();
    const post = await lenaPosts('public');
    expect(post.visibility).toBe('public');

    await as(jonas);
    expect((await store.getFeed()).map((i) => i.post.id)).toContain(post.id);

    await as(sophie);
    expect((await store.getFeed()).map((i) => i.post.id)).not.toContain(post.id);
    const onProfile = await store.getPostsOfUser(lena);
    expect(onProfile.map((i) => i.post.id)).toContain(post.id);
    expect(onProfile.every((i) => i.post.visibility === 'public')).toBe(true);
    expect(onProfile[0]?.author).toEqual({ id: lena, username: 'lena.laeuft', avatarUrl: null });
    expect(await store.getPost(post.id)).not.toBeNull();
    expect(await store.getActivity(post.activityId)).not.toBeNull();
    expect(await store.getPublicRoute(post.activityId)).not.toBeNull();
    // The profile itself stays private.
    expect(await store.getProfile(lena)).toBeNull();
  });

  it('public: strangers may look but not react or comment', async () => {
    const { store, as, lenaPosts } = await setup();
    const post = await lenaPosts('public');
    await as(sophie);
    expect(await errorCode(store.toggleReaction(post.id, '🔥'))).toBe('notAllowed');
    expect(await errorCode(store.addComment(post.id, 'Stark!'))).toBe('notAllowed');
    // Reporting what one sees is always possible.
    await store.report({ targetType: 'post', targetId: post.id, reason: 'spam' });
  });

  it('friends: only friends, never strangers', async () => {
    const { store, as, lenaPosts } = await setup();
    const post = await lenaPosts('friends');
    await as(mia);
    expect(await store.getPost(post.id)).not.toBeNull();
    await store.toggleReaction(post.id, '💪');

    await as(sophie);
    expect(await store.getPost(post.id)).toBeNull();
    const onProfile = await store.getPostsOfUser(lena);
    expect(onProfile.map((i) => i.post.id)).not.toContain(post.id);
    expect(onProfile.every((i) => i.post.visibility === 'public')).toBe(true);
    expect(await store.getActivity(post.activityId)).toBeNull();
    expect(await errorCode(store.toggleReaction(post.id, '🔥'))).toBe('notFound');
  });

  it('private: only the owner, but it still counts for the streak', async () => {
    const { store, as, lenaPosts } = await setup();
    const before = (await store.getMyProfile())?.streakCurrent ?? 0;
    const post = await lenaPosts('private');
    expect((await store.getFeed()).map((i) => i.post.id)).toContain(post.id);
    expect((await store.getMyProfile())?.lastProofDate).toBe('2026-12-10');
    expect((await store.getMyProfile())?.streakCurrent).toBeGreaterThanOrEqual(before);

    for (const friend of [jonas, mia, can]) {
      await as(friend);
      expect(await store.getPost(post.id)).toBeNull();
      expect((await store.getFeed()).map((i) => i.post.id)).not.toContain(post.id);
      expect(await store.getActivity(post.activityId)).toBeNull();
      expect(await store.getPublicRoute(post.activityId)).toBeNull();
    }
  });

  it('the owner changes it later; nobody else can', async () => {
    const { store, as, lenaPosts } = await setup();
    const post = await lenaPosts('private');
    await store.setPostVisibility(post.id, 'friends');

    await as(jonas);
    expect(await store.getPost(post.id)).not.toBeNull();
    expect(await errorCode(store.setPostVisibility(post.id, 'public'))).toBe('notAllowed');

    await as(lena);
    await store.setPostVisibility(post.id, 'private');
    await as(jonas);
    expect(await store.getPost(post.id)).toBeNull();
  });

  it('blocks hide public posts in both directions', async () => {
    const { store, as, lenaPosts } = await setup();
    const post = await lenaPosts('public');
    await store.blockUser(sophie);
    await as(sophie);
    expect(await store.getPost(post.id)).toBeNull();
    expect(await store.getUser(lena)).toBeNull();
  });

  it('getUser: name and relation of anyone not blocked, nothing else', async () => {
    const { store, as } = await setup();
    await as(lena);
    expect(await store.getUser(sophie)).toEqual({ id: sophie, username: 'sophie.moves', relation: 'incoming' });
    expect(await store.getUser(jonas)).toEqual({ id: jonas, username: 'jonas_rad', relation: 'friends' });
    expect(await store.getUser(lena)).toBeNull();
    expect(await store.getUser('00000000-0000-4000-8000-00000000ffff')).toBeNull();
  });

  it('the default visibility is only the owner’s and survives a restart', async () => {
    const { store, storage, as } = await setup();
    await as(lena);
    expect((await store.getMyProfile())?.defaultPostVisibility).toBe('friends');
    await store.setDefaultPostVisibility('public');
    expect(await errorCode(store.setDefaultPostVisibility('everyone' as PostVisibility))).toBe('notAllowed');

    const again = new LocalDataStore(storage, { clock: () => START, photos: memoryPhotoStore() });
    await again.init();
    expect((await again.getMyProfile())?.defaultPostVisibility).toBe('public');
    await as(jonas);
    expect(await store.getProfile(lena)).not.toHaveProperty('defaultPostVisibility');
  });

  it('discover: everyone’s public posts but mine, reactions only from friends', async () => {
    const { store, as, lenaPosts } = await setup();
    const own = await lenaPosts('public');
    const hidden = await lenaPosts('friends');

    // Lena sees public posts of friends (Jonas, Can) and of Sophie, never her own.
    const mine = await store.getDiscover();
    expect(mine.map((i) => i.post.id)).not.toContain(own.id);
    expect(mine.every((i) => i.post.visibility === 'public')).toBe(true);
    expect(new Set(mine.map((i) => i.author.username))).toEqual(new Set(['jonas_rad', 'can.kickt', 'sophie.moves']));
    expect(mine.map((i) => i.post.createdAt)).toEqual(mine.map((i) => i.post.createdAt).sort().reverse());
    expect(mine.find((i) => i.author.id === jonas)?.canInteract).toBe(true);
    expect(mine.find((i) => i.author.id === sophie)?.canInteract).toBe(false);

    // Sophie, a stranger, finds Lena's public post there but not the friends one.
    await as(sophie);
    const hers = await store.getDiscover();
    expect(hers.map((i) => i.post.id)).toContain(own.id);
    expect(hers.map((i) => i.post.id)).not.toContain(hidden.id);
    expect(hers.find((i) => i.post.id === own.id)?.canInteract).toBe(false);

    // A block removes the other person's posts from discover, both ways.
    await store.blockUser(lena);
    expect((await store.getDiscover()).some((i) => i.author.id === lena)).toBe(false);
    await as(lena);
    expect((await store.getDiscover()).some((i) => i.author.id === sophie)).toBe(false);
  });

  it('feed items say whether I may react', async () => {
    const { store, as } = await setup();
    await as(lena);
    expect((await store.getFeed()).every((i) => i.canInteract)).toBe(true);
    expect((await store.getPostsOfUser(sophie)).every((i) => !i.canInteract)).toBe(true);
  });

  it('seed: public and private examples', async () => {
    const { store, as } = await setup();
    await as(lena);
    // Sophie is no friend of Lena, but her gym workout is public.
    const sophies = await store.getPostsOfUser(sophie);
    expect(sophies.map((i) => [i.activity.sport, i.post.visibility])).toEqual([['gym', 'public']]);
    // Mia's oldest workout is private.
    expect((await store.getPostsOfUser(mia)).length).toBe(2);
    await as(mia);
    expect((await store.getPostsOfUser(mia)).map((i) => i.post.visibility)).toContain('private');
  });
});
