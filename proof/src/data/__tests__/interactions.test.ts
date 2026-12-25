import { describe, expect, it } from 'vitest';

import { DataStoreError } from '../DataStore';
import { LocalDataStore } from '../local/LocalDataStore';
import { SEED_USER_IDS } from '../seed';
import { REACTION_EMOJIS, type Database, type ReactionEmoji } from '../types';
import { memoryStorage } from './memoryStorage';

const START = new Date('2026-12-10T12:00:00Z');
const { lena, jonas, mia, can, sophie } = SEED_USER_IDS;

async function setup(userId: string = lena) {
  const storage = memoryStorage();
  const store = new LocalDataStore(storage, { clock: () => START });
  await store.init();
  await store.signInAsTestUser(userId);
  /** Id of the newest seed post of a user (read as that user, then back). */
  const postOf = async (author: string) => {
    const current = store.getSessionUserId();
    await store.signInAsTestUser(author);
    const [item] = await store.getPostsOfUser(author);
    if (current) await store.signInAsTestUser(current);
    if (!item) throw new Error(`no post of ${author}`);
    return item.post.id;
  };
  const saved = () => JSON.parse(storage.data.get('proof:db:v1') ?? '{}') as Database;
  return { store, postOf, saved };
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

describe('reactions', () => {
  it('toggles: the first tap gives the reaction, the second takes it back', async () => {
    const { store, postOf } = await setup();
    const postId = await postOf(jonas);

    const after = await store.toggleReaction(postId, '💪');
    expect(after.find((r) => r.emoji === '💪')).toEqual({ emoji: '💪', count: 1, mine: true });
    expect((await store.getPost(postId))?.reactions.find((r) => r.emoji === '💪')?.mine).toBe(true);

    const undone = await store.toggleReaction(postId, '💪');
    expect(undone.find((r) => r.emoji === '💪')).toBeUndefined();
  });

  it('allows several emojis per user, but each only once', async () => {
    const { store, postOf, saved } = await setup();
    const postId = await postOf(jonas);
    const before = (await store.getPost(postId))?.reactions ?? [];

    for (const emoji of REACTION_EMOJIS) {
      if (!before.some((r) => r.emoji === emoji && r.mine)) await store.toggleReaction(postId, emoji);
    }
    const reactions = (await store.getPost(postId))?.reactions ?? [];
    expect(reactions.filter((r) => r.mine).map((r) => r.emoji).sort()).toEqual([...REACTION_EMOJIS].sort());
    const rows = saved().reactions.filter((r) => r.postId === postId && r.userId === lena);
    expect(rows).toHaveLength(REACTION_EMOJIS.length);
  });

  it('counts only reactions of people I may see', async () => {
    // Mia's newest post: Lena 🔥, Sophie 💪 (not Lena's friend), Jonas 👏.
    const { store, postOf } = await setup();
    const item = await store.getPost(await postOf(mia));
    expect(item?.reactions).toEqual(
      expect.arrayContaining([
        { emoji: '🔥', count: 1, mine: true },
        { emoji: '👏', count: 1, mine: false },
      ]),
    );
    expect(item?.reactions.find((r) => r.emoji === '💪')).toBeUndefined();
  });

  it('refuses posts I may not see and emojis outside the set', async () => {
    const { store, postOf } = await setup();
    expect(await errorCode(store.toggleReaction(await postOf(sophie), '🔥'))).toBe('notFound');
    expect(await errorCode(store.toggleReaction(await postOf(jonas), '💩' as ReactionEmoji))).toBe('notAllowed');
  });
});

describe('comments', () => {
  it('lists comments oldest first and hides those of non-friends', async () => {
    const { store, postOf } = await setup();
    const miaPost = await postOf(mia);
    // Sophie's "Beast." is hidden for Lena (pending request only) ...
    expect(await store.getComments(miaPost)).toEqual([]);
    // ... but Mia, her friend, sees it.
    await store.signInAsTestUser(mia);
    expect((await store.getComments(miaPost)).map((c) => c.comment.text)).toEqual(['Beast.']);

    await store.signInAsTestUser(lena);
    const canPost = await postOf(can);
    const comments = await store.getComments(canPost);
    expect(comments.map((c) => [c.author.username, c.comment.text])).toEqual([
      ['lena.laeuft', 'Wer hat gewonnen?'],
      ['can.kickt', 'Wir natürlich 😎'],
    ]);
    expect(comments.map((c) => c.canDelete)).toEqual([true, false]);
    expect(comments[0]?.author).not.toHaveProperty('birthdate');
  });

  it('the post owner may delete every comment on their post', async () => {
    const { store, postOf } = await setup(can);
    const comments = await store.getComments(await postOf(can));
    expect(comments.map((c) => c.canDelete)).toEqual([true, true]);
  });

  it('adds a trimmed comment and counts it in the feed', async () => {
    const { store, postOf } = await setup();
    const postId = await postOf(jonas);
    const before = (await store.getPost(postId))?.commentCount ?? 0;

    const item = await store.addComment(postId, '  Starke Runde!  ');
    expect(item.comment).toMatchObject({ postId, userId: lena, text: 'Starke Runde!', createdAt: START.toISOString() });
    expect(item.canDelete).toBe(true);
    expect((await store.getPost(postId))?.commentCount).toBe(before + 1);
    expect((await store.getComments(postId)).at(-1)?.comment.id).toBe(item.comment.id);
  });

  it('refuses empty or too long comments and posts I may not see', async () => {
    const { store, postOf } = await setup();
    const postId = await postOf(jonas);
    expect(await errorCode(store.addComment(postId, '   '))).toBe('commentInvalid');
    expect(await errorCode(store.addComment(postId, 'x'.repeat(501)))).toBe('commentInvalid');
    expect(await errorCode(store.addComment(await postOf(sophie), 'Hi'))).toBe('notFound');
    expect(await errorCode(store.getComments(await postOf(sophie)))).toBe('notFound');
  });

  it('deletes: the author their own, the post owner any on their post, nobody else', async () => {
    const { store, postOf } = await setup();
    const jonasPost = await postOf(jonas);
    const byLena = await store.addComment(jonasPost, 'von Lena');
    const byMia = await (async () => {
      await store.signInAsTestUser(mia);
      return store.addComment(jonasPost, 'von Mia');
    })();

    // Mia may not delete Lena's comment on Jonas' post.
    expect(await errorCode(store.deleteComment(byLena.comment.id))).toBe('notAllowed');

    await store.signInAsTestUser(lena);
    await store.deleteComment(byLena.comment.id);

    await store.signInAsTestUser(jonas);
    await store.deleteComment(byMia.comment.id);
    const left = (await store.getComments(jonasPost)).map((c) => c.comment.text);
    expect(left).not.toContain('von Lena');
    expect(left).not.toContain('von Mia');

    expect(await errorCode(store.deleteComment('does-not-exist'))).toBe('notFound');
  });
});

describe('report', () => {
  it('stores reports of posts, comments and profiles with the reason code', async () => {
    const { store, postOf, saved } = await setup();
    const canPost = await postOf(can);
    const canComment = (await store.getComments(canPost)).find((c) => c.author.id === can);

    await store.report({ targetType: 'post', targetId: canPost, reason: 'fake_activity' });
    await store.report({ targetType: 'comment', targetId: canComment!.comment.id, reason: 'harassment' });
    // Sophie is no friend (only a pending request), her profile can still be reported.
    await store.report({ targetType: 'profile', targetId: sophie, reason: 'spam' });

    // The seed has a few reports by others already (moderation sample).
    const mine = saved().reports.filter((r) => r.reporterId === lena);
    expect(mine.map((r) => [r.reporterId, r.targetType, r.reason])).toEqual([
      [lena, 'post', 'fake_activity'],
      [lena, 'comment', 'harassment'],
      [lena, 'profile', 'spam'],
    ]);
  });

  it('refuses own content, invisible posts and unknown reasons', async () => {
    const { store, postOf } = await setup();
    expect(await errorCode(store.report({ targetType: 'post', targetId: await postOf(lena), reason: 'spam' }))).toBe(
      'notAllowed',
    );
    expect(await errorCode(store.report({ targetType: 'profile', targetId: lena, reason: 'spam' }))).toBe('notAllowed');
    expect(await errorCode(store.report({ targetType: 'post', targetId: await postOf(sophie), reason: 'spam' }))).toBe(
      'notFound',
    );
    expect(
      await errorCode(store.report({ targetType: 'profile', targetId: jonas, reason: 'boring' as 'spam' })),
    ).toBe('notAllowed');
  });
});

describe('block from the feed', () => {
  it('hides posts, comments and reactions both ways and ends the friendship for good', async () => {
    const { store, postOf } = await setup();
    // Seed: Lena commented on Can's newest post; she also reacts, then blocks him.
    const canPost = await postOf(can);
    await store.toggleReaction(canPost, '👏');
    await store.blockUser(can);

    expect((await store.getFeed()).some((i) => i.author.id === can)).toBe(false);
    expect(await store.getPost(canPost)).toBeNull();
    expect(await errorCode(store.getComments(canPost))).toBe('notFound');
    expect(await errorCode(store.toggleReaction(canPost, '🔥'))).toBe('notFound');
    expect(await store.getProfile(can)).toBeNull();

    // Can no longer sees Lena's comment and reaction on his post.
    await store.signInAsTestUser(can);
    const comments = await store.getComments(canPost);
    expect(comments.map((c) => c.author.id)).toEqual([can]);
    // Seed: Sophie 👏, Lena 🔥; Lena's 🔥 and 👏 are gone for Can.
    expect((await store.getPost(canPost))?.reactions).toEqual([{ emoji: '👏', count: 1, mine: false }]);

    // Unblocking does not make them friends again.
    await store.signInAsTestUser(lena);
    await store.unblockUser(can);
    expect(await store.getPost(canPost)).toBeNull();
    expect((await store.listBlockedUsers()).length).toBe(0);
  });
});
