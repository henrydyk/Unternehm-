import { describe, expect, it } from 'vitest';

import { DataStoreError } from '../DataStore';
import { LocalDataStore } from '../local/LocalDataStore';
import { knownReasons } from '../moderation';
import { memoryPhotoStore } from '../photos';
import { SEED_USER_IDS } from '../seed';
import { memoryStorage } from './memoryStorage';

const NOW = new Date('2026-12-10T12:00:00Z');
const { lena, jonas, mia, can } = SEED_USER_IDS;

async function setup(as: string = lena) {
  const storage = memoryStorage();
  const store = new LocalDataStore(storage, { clock: () => NOW, photos: memoryPhotoStore() });
  await store.init();
  await store.signInAsTestUser(as);
  return { store, storage };
}

async function errorCode(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
  } catch (e) {
    if (e instanceof DataStoreError) return e.code;
    throw e;
  }
  return 'none';
}

describe('moderation (prototype)', () => {
  it('only moderators see the queue; lena.laeuft moderates in the prototype', async () => {
    const { store } = await setup(jonas);
    expect(await store.isModerator()).toBe(false);
    expect(await errorCode(store.getModerationQueue())).toBe('notAllowed');
    expect(await errorCode(store.moderate({ action: 'deleteAccount', userId: can }))).toBe('notAllowed');

    const { store: lenaStore } = await setup(lena);
    expect(await lenaStore.isModerator()).toBe(true);
  });

  it('groups the seed reports, most reported first, without reporters', async () => {
    const { store } = await setup();
    const queue = await store.getModerationQueue();
    expect(queue.map((i) => [i.targetType, i.reportCount, i.author?.username])).toEqual([
      ['comment', 2, 'can.kickt'],
      ['post', 1, 'jonas_rad'],
      ['profile', 1, 'can.kickt'],
    ]);
    expect(queue[0]!.comment?.text).toContain('Proteinshakes');
    expect(queue[0]!.reasons).toEqual([{ reason: 'spam', count: 2 }]);
    expect(queue[1]!.post?.sport).toBe('ride');
    expect(queue[1]!.post?.photos.back).not.toBe('');
    expect(JSON.stringify(queue)).not.toContain(mia);
  });

  it('dismisses: the content stays, the reports are closed', async () => {
    const { store } = await setup();
    const post = (await store.getModerationQueue()).find((i) => i.targetType === 'post')!;
    await store.moderate({ action: 'dismiss', targetType: 'post', targetId: post.targetId });
    expect((await store.getModerationQueue()).map((i) => i.targetType)).toEqual(['comment', 'profile']);
    expect((await store.getPostsOfUser(jonas)).some((p) => p.post.id === post.targetId)).toBe(true);
    expect(await errorCode(store.moderate({ action: 'dismiss', targetType: 'post', targetId: post.targetId }))).toBe(
      'notFound',
    );
  });

  it('removes a comment, and a post with its comments and reactions', async () => {
    const { store } = await setup();
    const queue = await store.getModerationQueue();
    const comment = queue.find((i) => i.targetType === 'comment')!;
    await store.moderate({ action: 'remove', targetType: 'comment', targetId: comment.targetId });
    expect((await store.getComments(comment.comment!.postId)).some((c) => c.comment.id === comment.targetId)).toBe(
      false,
    );

    const post = queue.find((i) => i.targetType === 'post')!;
    await store.moderate({ action: 'remove', targetType: 'post', targetId: post.targetId });
    expect((await store.getPostsOfUser(jonas)).some((p) => p.post.id === post.targetId)).toBe(false);
    expect((await store.getModerationQueue()).map((i) => i.targetType)).toEqual(['profile']);
    // Only reported things; a profile goes only with its account.
    expect(await errorCode(store.moderate({ action: 'remove', targetType: 'post', targetId: 'nope' }))).toBe(
      'notFound',
    );
    expect(await errorCode(store.moderate({ action: 'remove', targetType: 'comment', targetId: post.targetId }))).toBe(
      'notFound',
    );
  });

  it('deletes a reported account with everything, never an unreported one or the own', async () => {
    const { store } = await setup();
    expect(await errorCode(store.moderate({ action: 'deleteAccount', userId: lena }))).toBe('notAllowed');
    expect(await errorCode(store.moderate({ action: 'deleteAccount', userId: mia }))).toBe('notFound');
    await store.moderate({ action: 'deleteAccount', userId: can });
    expect(await store.findUserByUsername('can.kickt')).toBeNull();
    // Its reports went too: Can had reported Jonas' post.
    expect(await store.getModerationQueue()).toEqual([]);
    expect(store.getSessionUserId()).toBe(lena);
  });

  it('stored data from before moderation gets the moderator and the sample reports once', async () => {
    const { storage } = await setup();
    const raw = JSON.parse((await storage.getItem('proof:db:v1'))!);
    delete raw.moderators;
    raw.reports = [];
    await storage.setItem('proof:db:v1', JSON.stringify(raw));
    const reload = async () => {
      const store = new LocalDataStore(storage, { clock: () => NOW, photos: memoryPhotoStore() });
      await store.init();
      await store.signInAsTestUser(lena);
      return store;
    };
    const first = await reload();
    expect(await first.getModerationQueue()).toHaveLength(3);
    const spam = (await first.getModerationQueue())[0]!;
    const count = (await first.getComments(spam.comment!.postId)).length;
    await first.moderate({ action: 'dismiss', targetType: 'profile', targetId: can });
    const second = await reload();
    expect(await second.getModerationQueue()).toHaveLength(2);
    expect(await second.getComments(spam.comment!.postId)).toHaveLength(count);
  });

  it('unknown reason codes count as other', () => {
    expect(
      knownReasons([
        { reason: 'spam', count: 1 },
        { reason: 'whatever', count: 2 },
        { reason: 'other', count: 1 },
      ]),
    ).toEqual([
      { reason: 'other', count: 3 },
      { reason: 'spam', count: 1 },
    ]);
  });
});
