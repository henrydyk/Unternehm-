import { describe, expect, it } from 'vitest';

import { DataStoreError } from '../DataStore';
import { LocalDataStore } from '../local/LocalDataStore';
import { SEED_USER_IDS } from '../seed';
import type { Database } from '../types';
import { memoryStorage } from './memoryStorage';

const START = new Date('2026-12-10T12:00:00Z');
const { lena, jonas, mia, can, sophie } = SEED_USER_IDS;

// Seed, seen from Jonas: friends with Lena and Mia, Can asked him (pending), no relation to Sophie.
async function setup(userId: string = jonas) {
  const storage = memoryStorage();
  const store = new LocalDataStore(storage, { clock: () => START });
  await store.init();
  await store.signInAsTestUser(userId);
  const saved = () => JSON.parse(storage.data.get('proof:db:v1') ?? '{}') as Database;
  const as = (user: string) => store.signInAsTestUser(user);
  return { store, saved, as };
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

async function feedAuthors(store: LocalDataStore): Promise<Set<string>> {
  return new Set((await store.getFeed()).map((item) => item.author.id));
}

describe('username search', () => {
  it('finds exact names only and returns nothing but id, name and relation', async () => {
    const { store } = await setup();
    expect(await store.findUserByUsername('sophie.moves')).toEqual({
      id: sophie,
      username: 'sophie.moves',
      relation: 'none',
    });
    expect((await store.findUserByUsername('  Can.Kickt '))?.relation).toBe('incoming');
    expect((await store.findUserByUsername('lena.laeuft'))?.relation).toBe('friends');
    expect(await store.findUserByUsername('sophie')).toBeNull();
    expect(await store.findUserByUsername('nobody.here')).toBeNull();
    expect(await store.findUserByUsername('x')).toBeNull();
  });

  it('never finds myself', async () => {
    const { store } = await setup();
    expect(await store.findUserByUsername('jonas_rad')).toBeNull();
  });

  it('hides users behind a block in either direction', async () => {
    const { store, as } = await setup(sophie);
    await store.blockUser(jonas);
    expect(await store.findUserByUsername('jonas_rad')).toBeNull();
    await as(jonas);
    expect(await store.findUserByUsername('sophie.moves')).toBeNull();
  });
});

describe('friend lists', () => {
  it('lists confirmed friends by name, without open requests', async () => {
    const { store } = await setup();
    expect((await store.listFriends()).map((p) => p.username)).toEqual(['lena.laeuft', 'mia.lifts']);
  });

  it('lists open requests in both directions with only id and name', async () => {
    const { store } = await setup();
    expect(await store.listFriendRequests()).toEqual([
      { userId: can, username: 'can.kickt', direction: 'incoming', createdAt: expect.any(String) },
    ]);
    await store.sendFriendRequest(sophie);
    const requests = await store.listFriendRequests();
    expect(requests.map((r) => [r.username, r.direction])).toEqual([
      ['sophie.moves', 'outgoing'],
      ['can.kickt', 'incoming'],
    ]);
  });

  it('keeps the profile of someone who only asked private', async () => {
    const { store } = await setup();
    expect(await store.getProfile(can)).toBeNull();
    expect(await feedAuthors(store)).not.toContain(can);
  });
});

describe('friend requests', () => {
  it('sends a request once, even when tapped twice', async () => {
    const { store, saved, as } = await setup();
    expect(await store.sendFriendRequest(sophie)).toBe('outgoing');
    expect(await store.sendFriendRequest(sophie)).toBe('outgoing');
    const rows = saved().friendships.filter((f) => [f.requesterId, f.addresseeId].includes(sophie) && [f.requesterId, f.addresseeId].includes(jonas));
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ requesterId: jonas, addresseeId: sophie, status: 'pending' });

    await as(sophie);
    expect((await store.listFriendRequests()).find((r) => r.userId === jonas)?.direction).toBe('incoming');
  });

  it('accepts instead when the other person already asked', async () => {
    const { store, saved } = await setup();
    expect(await store.sendFriendRequest(can)).toBe('friends');
    expect(saved().friendships.filter((f) => f.requesterId === can && f.addresseeId === jonas)).toEqual([
      expect.objectContaining({ status: 'accepted' }),
    ]);
  });

  it('accepting makes profile and posts visible on both sides', async () => {
    const { store, as } = await setup();
    await store.acceptFriendRequest(can);
    expect(await store.getProfile(can)).not.toBeNull();
    expect(await feedAuthors(store)).toContain(can);
    expect((await store.listFriends()).map((p) => p.id)).toContain(can);
    expect(await store.listFriendRequests()).toEqual([]);

    await as(can);
    expect(await store.getProfile(jonas)).not.toBeNull();
    expect(await feedAuthors(store)).toContain(jonas);
  });

  it('only the addressee can accept', async () => {
    const { store, as } = await setup(can);
    expect(await errorCode(store.acceptFriendRequest(jonas))).toBe('notFound');
    await as(jonas);
    expect(await errorCode(store.acceptFriendRequest(sophie))).toBe('notFound');
  });

  it('refuses requests to myself, unknown users and across a block', async () => {
    const { store } = await setup();
    expect(await errorCode(store.sendFriendRequest(jonas))).toBe('notAllowed');
    expect(await errorCode(store.sendFriendRequest('00000000-0000-4000-8000-0000000000ff'))).toBe('notFound');
    await store.blockUser(sophie);
    expect(await errorCode(store.sendFriendRequest(sophie))).toBe('notFound');
  });

  it('blocking removes an open request', async () => {
    const { store } = await setup();
    await store.blockUser(can);
    expect(await store.listFriendRequests()).toEqual([]);
  });
});

describe('removing', () => {
  it('declines an incoming request', async () => {
    const { store, as } = await setup();
    await store.removeFriendship(can);
    expect(await store.listFriendRequests()).toEqual([]);
    await as(can);
    expect(await store.listFriendRequests()).toEqual([]);
    expect((await store.findUserByUsername('jonas_rad'))?.relation).toBe('none');
  });

  it('withdraws my own request', async () => {
    const { store, as } = await setup();
    await store.sendFriendRequest(sophie);
    await store.removeFriendship(sophie);
    expect(await store.listFriendRequests()).toHaveLength(1); // only Can's
    await as(sophie);
    expect((await store.listFriendRequests()).some((r) => r.userId === jonas)).toBe(false);
  });

  it('ending a friendship hides profile and posts for both, and can be asked again', async () => {
    const { store, as } = await setup();
    expect(await feedAuthors(store)).toContain(lena);
    await store.removeFriendship(lena);
    expect(await store.getProfile(lena)).toBeNull();
    expect(await feedAuthors(store)).not.toContain(lena);
    expect((await store.listFriends()).map((p) => p.username)).toEqual(['mia.lifts']);

    await as(lena);
    expect(await feedAuthors(store)).not.toContain(jonas);
    expect(await store.sendFriendRequest(jonas)).toBe('outgoing');
  });

  it('is fine when there is nothing to remove', async () => {
    const { store } = await setup();
    await expect(store.removeFriendship(sophie)).resolves.toBeUndefined();
    expect((await store.listFriends()).map((p) => p.id)).toEqual([lena, mia]);
  });
});

describe('own profile in the prototype', () => {
  it('test users accept at once, so a new profile can make friends on one phone', async () => {
    const store = new LocalDataStore(memoryStorage(), { clock: () => START });
    await store.init();
    await store.createProfile({ username: 'tim.test', birthdate: '2001-03-14', favoriteSports: ['run'] });
    expect(await store.getInstantFriends()).toEqual([
      'lena.laeuft',
      'jonas_rad',
      'mia.lifts',
      'can.kickt',
      'sophie.moves',
    ]);

    expect(await store.sendFriendRequest(lena)).toBe('friends');
    expect((await store.listFriends()).map((f) => f.username)).toEqual(['lena.laeuft']);
    expect(await feedAuthors(store)).toContain(lena);
    expect(await store.getInstantFriends()).not.toContain('lena.laeuft');
  });

  it('test users still ask each other as usual', async () => {
    const { store } = await setup(jonas);
    expect(await store.getInstantFriends()).toEqual([]);
    expect(await store.sendFriendRequest(sophie)).toBe('outgoing');
  });
});
