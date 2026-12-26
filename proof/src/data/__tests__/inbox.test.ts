import { describe, expect, it } from 'vitest';

import { finishInbox, INBOX_LIMIT, unreadCount } from '../inbox';
import { LocalDataStore } from '../local/LocalDataStore';
import { memoryPhotoStore } from '../photos';
import { SEED_USER_IDS } from '../seed';
import type { InboxItem } from '../types';
import { memoryStorage } from './memoryStorage';

const NOW = new Date('2026-12-10T12:00:00Z');
const { lena, can, sophie } = SEED_USER_IDS;

async function setup(as: string = lena) {
  const store = new LocalDataStore(memoryStorage(), { clock: () => NOW, photos: memoryPhotoStore() });
  await store.init();
  await store.signInAsTestUser(as);
  return store;
}

describe('inbox (prototype)', () => {
  it('shows what friends did on my proofs, newest first, never my own doings', async () => {
    const store = await setup();
    const items = await store.getInbox();
    const kinds = new Set(items.map((i) => i.kind));
    expect(kinds).toEqual(new Set(['reaction', 'comment', 'liveReaction', 'friendRequest']));
    expect(items.every((i) => i.actor.id !== lena)).toBe(true);
    const times = items.map((i) => Date.parse(i.createdAt));
    expect(times).toEqual([...times].sort((a, b) => b - a));
    const spam = items.find((i) => i.kind === 'comment' && i.text?.includes('Proteinshakes'));
    expect(spam).toMatchObject({ actor: { username: 'can.kickt' }, sport: 'run' });
    expect(spam!.postCreatedAt).not.toBeNull();
    expect(items.find((i) => i.kind === 'liveReaction')!.selfieUrl).toBeTruthy();
    // Sophie only asked: a stranger, by name only.
    expect(items.find((i) => i.kind === 'friendRequest')).toMatchObject({
      actor: { id: sophie, username: 'sophie.moves', avatarUrl: null },
    });
  });

  it('drops people I block', async () => {
    const store = await setup();
    await store.blockUser(can);
    expect((await store.getInbox()).some((i) => i.actor.id === can)).toBe(false);
  });

  it('tells my own profile when a test user said yes', async () => {
    const store = new LocalDataStore(memoryStorage(), { clock: () => NOW, photos: memoryPhotoStore() });
    await store.init();
    await store.createProfile({ username: 'tim.test', birthdate: '2001-03-14', favoriteSports: ['run'] });
    expect(await store.getInbox()).toEqual([]);
    await store.sendFriendRequest(lena);
    expect(await store.getInbox()).toMatchObject([{ kind: 'friendAccepted', actor: { username: 'lena.laeuft' } }]);
  });
});

describe('inbox rules', () => {
  const item = (id: string, createdAt: string): InboxItem => ({
    id,
    kind: 'reaction',
    actor: { id: 'a', username: 'a', avatarUrl: null },
    createdAt,
    postId: 'p',
    postCreatedAt: createdAt,
    sport: 'run',
    emoji: '🔥',
    text: null,
    selfieUrl: null,
  });

  it('keeps 30 days and at most the limit, server and app times mixed', () => {
    const many = Array.from({ length: INBOX_LIMIT + 5 }, (_, i) =>
      item(`r${i}`, new Date(NOW.getTime() - i * 60_000).toISOString()),
    );
    const old = item('old', '2026-11-01T12:00:00Z');
    const server = item('server', '2026-12-10T11:59:30.123456+00:00');
    const result = finishInbox([...many, old, server], [], NOW);
    expect(result).toHaveLength(INBOX_LIMIT);
    expect(result.map((i) => i.id).slice(0, 3)).toEqual(['r0', 'server', 'r1']);
    expect(result.some((i) => i.id === 'old')).toBe(false);
  });

  it('adds only requests to me', () => {
    const result = finishInbox(
      [],
      [
        { userId: 'x', username: 'x.y', direction: 'incoming', createdAt: NOW.toISOString() },
        { userId: 'z', username: 'z.y', direction: 'outgoing', createdAt: NOW.toISOString() },
      ],
      NOW,
    );
    expect(result.map((i) => [i.kind, i.actor.username])).toEqual([['friendRequest', 'x.y']]);
  });

  it('counts what came after I last looked', () => {
    const items = [item('a', '2026-12-10T11:00:00Z'), item('b', '2026-12-10T09:00:00.5+00:00')];
    expect(unreadCount(items, null)).toBe(2);
    expect(unreadCount(items, '2026-12-10T10:00:00.000Z')).toBe(1);
    expect(unreadCount(items, NOW.toISOString())).toBe(0);
  });
});
