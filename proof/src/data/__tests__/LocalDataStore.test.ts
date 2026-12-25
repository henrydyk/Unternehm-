import { beforeEach, describe, expect, it } from 'vitest';

import { GPS_SCENARIOS } from '@/dev/testRoutes';

import { DataStoreError } from '../DataStore';
import { LocalDataStore } from '../local/LocalDataStore';
import { memoryPhotoStore } from '../photos';
import { SEED_USER_IDS } from '../seed';
import { memoryStorage } from './memoryStorage';

const now = new Date('2026-12-10T12:00:00Z');
const { lena, jonas, mia, can, sophie } = SEED_USER_IDS;

async function storeAs(userId: string | null) {
  const storage = memoryStorage();
  const store = new LocalDataStore(storage, { clock: () => now });
  await store.init();
  if (userId) await store.signInAsTestUser(userId);
  return { store, storage };
}

describe('LocalDataStore', () => {
  let store: LocalDataStore;

  beforeEach(async () => {
    ({ store } = await storeAs(lena));
  });

  it('seeds on first start and lists the 5 test users without birthdates', async () => {
    const users = await store.listTestUsers();
    expect(users).toHaveLength(5);
    for (const u of users) expect(u).not.toHaveProperty('birthdate');
  });

  it('shows only own and friends’ posts in the feed', async () => {
    const feed = await store.getFeed();
    const authors = new Set(feed.map((i) => i.author.id));
    expect(authors).toEqual(new Set([lena, jonas, mia, can]));
    expect(authors.has(sophie)).toBe(false); // pending request only
  });

  it('sorts the feed newest first', async () => {
    const feed = await store.getFeed();
    const times = feed.map((i) => i.post.createdAt);
    expect([...times].sort().reverse()).toEqual(times);
  });

  it('hides reactions and comments of non-friends', async () => {
    // Can is Lena's friend, Sophie is not. Sophie reacted to Can's post.
    const feed = await store.getFeed();
    const canPost = feed.find((i) => i.author.id === can && i.reactions.length > 0)!;
    const total = canPost.reactions.reduce((n, r) => n + r.count, 0);
    expect(total).toBe(1); // only Lena's own 🔥, not Sophie's 👏
    expect(canPost.reactions[0]).toMatchObject({ emoji: '🔥', mine: true });
  });

  it('returns no profile and only public posts for strangers', async () => {
    expect(await store.getProfile(sophie)).toBeNull();
    expect((await store.getPostsOfUser(sophie)).map((i) => i.post.visibility)).toEqual(['public']);
    expect(await store.getProfile(jonas)).toMatchObject({ username: 'jonas_rad' });
  });

  it('blocking hides content both ways and ends the friendship', async () => {
    await store.blockUser(jonas);
    expect((await store.getFeed()).some((i) => i.author.id === jonas)).toBe(false);
    expect(await store.getProfile(jonas)).toBeNull();
    expect((await store.listBlockedUsers()).map((p) => p.id)).toEqual([jonas]);

    await store.signInAsTestUser(jonas);
    expect((await store.getFeed()).some((i) => i.author.id === lena)).toBe(false);

    await store.signInAsTestUser(lena);
    await store.unblockUser(jonas);
    expect(await store.listBlockedUsers()).toEqual([]);
    // Unblocking does not silently restore the friendship.
    expect(await store.getProfile(jonas)).toBeNull();
  });

  it('cannot block yourself', async () => {
    await expect(store.blockUser(lena)).rejects.toBeInstanceOf(DataStoreError);
  });

  it('requires a session for reads', async () => {
    const { store: anon } = await storeAs(null);
    await expect(anon.getFeed()).rejects.toMatchObject({ code: 'notSignedIn' });
  });
});

describe('LocalDataStore.createProfile', () => {
  it('creates an adult profile and signs in', async () => {
    const { store } = await storeAs(null);
    const events: (string | null)[] = [];
    store.onSessionChange((id) => events.push(id));
    const profile = await store.createProfile({
      username: ' Neu.Hier ',
      birthdate: '2000-01-01',
      favoriteSports: ['gym', 'run'],
    });
    expect(profile.username).toBe('neu.hier');
    expect(profile.favoriteSports).toEqual(['run', 'gym']);
    expect(store.getSessionUserId()).toBe(profile.id);
    expect(events).toEqual([profile.id]);
    expect(await store.getFeed()).toEqual([]); // no friends yet
  });

  it('refuses under-18s even if the UI was bypassed', async () => {
    const { store } = await storeAs(null);
    await expect(
      store.createProfile({ username: 'kid', birthdate: '2009-01-01', favoriteSports: ['run'] }),
    ).rejects.toMatchObject({ code: 'tooYoung' });
  });

  it('refuses taken and invalid usernames', async () => {
    const { store } = await storeAs(null);
    expect(await store.isUsernameAvailable('LENA.LAEUFT')).toBe(false);
    await expect(
      store.createProfile({ username: 'lena.laeuft', birthdate: '2000-01-01', favoriteSports: ['run'] }),
    ).rejects.toMatchObject({ code: 'usernameTaken' });
    await expect(
      store.createProfile({ username: 'x', birthdate: '2000-01-01', favoriteSports: ['run'] }),
    ).rejects.toMatchObject({ code: 'usernameInvalid' });
  });
});

describe('LocalDataStore persistence and deletion', () => {
  it('keeps data and session across restarts', async () => {
    const { storage } = await storeAs(mia);
    const reopened = new LocalDataStore(storage, { clock: () => now });
    await reopened.init();
    expect(reopened.getSessionUserId()).toBe(mia);
  });

  it('deleteAccount removes every trace of the user and signs out', async () => {
    const photos = memoryPhotoStore();
    const storage = memoryStorage();
    const store = new LocalDataStore(storage, { clock: () => now, photos });
    await store.init();
    await store.signInAsTestUser(lena);
    const rec = GPS_SCENARIOS.runValid(now.getTime());
    const activity = await store.submitActivity({ source: 'gps', ...rec });
    await store.createPost({ activityId: activity.id, photoBackUri: 'file:///b.jpg', photoFrontUri: 'file:///f.jpg', visibility: 'friends' });
    expect(photos.files.size).toBe(2);

    await store.deleteAccount();

    expect(store.getSessionUserId()).toBeNull();
    expect(photos.files.size).toBe(0);

    const raw = JSON.parse(storage.data.get('proof:db:v1')!) as Record<string, unknown[]>;
    const json = JSON.stringify(raw);
    expect(json).not.toContain(lena);
    // Posts Lena reacted to / commented on still exist, her reactions do not.
    expect(raw.posts!.length).toBe(12 - 3);
    // Challenges she created survive without a creator (like ON DELETE SET NULL).
    expect(raw.challenges).toHaveLength(3);
  });

  it('resetPrototypeData re-creates the seed and signs out', async () => {
    const { store } = await storeAs(lena);
    await store.blockUser(jonas);
    await store.resetPrototypeData();
    expect(store.getSessionUserId()).toBeNull();
    await store.signInAsTestUser(lena);
    expect(await store.listBlockedUsers()).toEqual([]);
  });
});

describe('LocalDataStore hard streak', () => {
  it('stores 0 for a streak without a proof today or yesterday, like the nightly server job', async () => {
    const { store } = await storeAs(sophie); // last proof 3 days ago in the seed
    expect(await store.getMyProfile()).toMatchObject({ streakCurrent: 0, streakBest: 6 });
  });

  it('keeps a streak alive through the day after the last proof, then drops it at Berlin midnight', async () => {
    const storage = memoryStorage();
    let clock = new Date('2026-12-10T12:00:00Z');
    const open = async () => {
      const store = new LocalDataStore(storage, { clock: () => clock });
      await store.init();
      await store.signInAsTestUser(lena);
      return store;
    };
    const first = await open();
    const before = await first.getMyProfile(); // Lena posted today (seed)
    expect(before?.streakCurrent).toBe(12);

    clock = new Date('2026-12-11T22:59:00Z'); // 23:59 in Berlin the next day
    expect((await (await open()).getMyProfile())?.streakCurrent).toBe(12);

    clock = new Date('2026-12-11T23:00:00Z'); // 00:00 in Berlin: a whole day without proof
    expect(await (await open()).getMyProfile()).toMatchObject({ streakCurrent: 0, streakBest: 30 });
  });
});
