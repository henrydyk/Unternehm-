import { describe, expect, it } from 'vitest';

import { DataStoreError } from '../DataStore';
import { LocalDataStore } from '../local/LocalDataStore';
import { SEED_USER_IDS } from '../seed';
import type { ChallengeView, Database } from '../types';
import { memoryStorage } from './memoryStorage';

// Thursday. This week is 2026-12-07 (Mon) … 2026-12-13 (Sun).
const START = new Date('2026-12-10T12:00:00Z');
const THIS_WEEK = '2026-12-07';
const NEXT_WEEK = '2026-12-14';
const { lena, jonas, mia, can, sophie } = SEED_USER_IDS;

async function setup(userId: string = jonas) {
  const storage = memoryStorage();
  let now = START;
  const store = new LocalDataStore(storage, { clock: () => now });
  await store.init();
  await store.signInAsTestUser(userId);
  const as = (user: string) => store.signInAsTestUser(user);
  const setNow = (iso: string) => {
    now = new Date(iso);
  };
  return { store, storage, as, setNow };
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

async function byName(store: LocalDataStore, name: string): Promise<ChallengeView> {
  const view = (await store.listChallenges()).find((v) => v.challenge.name === name);
  if (!view) throw new Error(`challenge ${name} not visible`);
  return view;
}

const board = (view: ChallengeView) => view.leaderboard.map((r) => [r.username, r.value, r.rank]);

describe('challenge list', () => {
  it('lists my challenges and invitations, newest week first', async () => {
    const { store } = await setup(jonas);
    const list = await store.listChallenges();
    expect(list.map((v) => [v.challenge.name, v.membership, v.isCreator])).toEqual([
      ['Winter Arc', 'invited', false],
      ['Kilometer-Krieg', 'joined', true],
      ['Proof-Woche', 'joined', false],
    ]);
    expect(list[0]?.challenge.weekStart).toBe(NEXT_WEEK);
    expect(list[1]?.challenge).toMatchObject({ weekStart: THIS_WEEK, weekEnd: '2026-12-13' });
  });

  it('shows nothing to people who are not part of a challenge', async () => {
    const { store, as } = await setup(lena);
    const ids = (await store.listChallenges()).map((v) => v.challenge.id);
    await as(sophie);
    expect(await store.listChallenges()).toEqual([]);
    for (const id of ids) expect(await store.getChallenge(id)).toBeNull();
  });
});

describe('leaderboard', () => {
  it('ranks joined members by proofs of this week; ties share a rank', async () => {
    const { store } = await setup(lena);
    const view = await byName(store, 'Proof-Woche');
    expect(board(view)).toEqual([
      ['lena.laeuft', 3, 1],
      ['mia.lifts', 3, 1],
      ['jonas_rad', 2, 3],
    ]);
    expect(view.leaderboard.find((r) => r.isMe)?.userId).toBe(lena);
    expect(view.invitedCount).toBe(1); // Can has not joined yet
  });

  it('sums meters for a distance challenge', async () => {
    const { store } = await setup(jonas);
    expect(board(await byName(store, 'Kilometer-Krieg'))).toEqual([
      ['jonas_rad', 54_000, 1],
      ['lena.laeuft', 23_820, 2],
    ]);
  });

  it('shows invited people no scores until they join', async () => {
    const { store } = await setup(can);
    const invite = await byName(store, 'Proof-Woche');
    expect(invite).toMatchObject({ membership: 'invited', leaderboard: [], creatorUsername: 'lena.laeuft' });

    await store.joinChallenge(invite.challenge.id);
    const joined = await store.getChallenge(invite.challenge.id);
    expect(joined?.membership).toBe('joined');
    expect(joined?.invitedCount).toBe(0);
    expect(board(joined!)).toContainEqual(['can.kickt', 2, 3]); // tied with jonas_rad
  });

  it('only counts proofs inside the challenge week', async () => {
    const { store } = await setup(jonas);
    const view = await byName(store, 'Winter Arc');
    await store.joinChallenge(view.challenge.id);
    const next = await store.getChallenge(view.challenge.id);
    expect(next?.leaderboard.every((r) => r.value === 0)).toBe(true);
  });

  it('hides members behind a block, only for the people involved', async () => {
    const { store, as } = await setup(lena);
    await store.blockUser(mia);
    const id = (await byName(store, 'Proof-Woche')).challenge.id;
    expect((await store.getChallenge(id))?.leaderboard.map((r) => r.username)).toEqual([
      'lena.laeuft',
      'jonas_rad',
    ]);
    await as(jonas);
    expect((await store.getChallenge(id))?.leaderboard).toHaveLength(3);
  });
});

describe('creating challenges', () => {
  const input = { name: 'Rad-Duell', metric: 'distance' as const, weekStart: THIS_WEEK, inviteIds: [lena] };

  it('creates a challenge with me joined and friends invited', async () => {
    const { store, as } = await setup(jonas);
    const view = await store.createChallenge({ ...input, name: '  Rad-Duell  ', inviteIds: [lena, lena, mia] });
    expect(view).toMatchObject({
      isCreator: true,
      membership: 'joined',
      creatorUsername: 'jonas_rad',
      invitedCount: 2,
    });
    expect(view.challenge).toMatchObject({ name: 'Rad-Duell', weekStart: THIS_WEEK, weekEnd: '2026-12-13' });
    expect(board(view)).toEqual([['jonas_rad', 54_000, 1]]);

    await as(lena);
    expect((await byName(store, 'Rad-Duell')).membership).toBe('invited');
  });

  it('allows next week, refuses past weeks and days that are not a Monday', async () => {
    const { store } = await setup(jonas);
    expect((await store.createChallenge({ ...input, weekStart: NEXT_WEEK })).challenge.weekEnd).toBe('2026-12-20');
    expect(await errorCode(store.createChallenge({ ...input, weekStart: '2026-11-30' }))).toBe('challengeInvalid');
    expect(await errorCode(store.createChallenge({ ...input, weekStart: '2026-12-08' }))).toBe('challengeInvalid');
    expect(await errorCode(store.createChallenge({ ...input, weekStart: 'next week' }))).toBe('challengeInvalid');
  });

  it('checks name, metric and that somebody is invited', async () => {
    const { store } = await setup(jonas);
    const bad = [
      { ...input, name: '   ' },
      { ...input, name: 'x'.repeat(41) },
      { ...input, metric: 'kcal' as never },
      { ...input, inviteIds: [] },
    ];
    for (const b of bad) expect(await errorCode(store.createChallenge(b))).toBe('challengeInvalid');
    // 40 emoji are 40 characters, like char_length() in Postgres.
    expect((await store.createChallenge({ ...input, name: '🔥'.repeat(40) })).challenge.name).toHaveLength(80);
  });

  it('only invites friends, never myself or blocked people', async () => {
    const { store } = await setup(jonas);
    expect(await errorCode(store.createChallenge({ ...input, inviteIds: [sophie] }))).toBe('notAllowed');
    expect(await errorCode(store.createChallenge({ ...input, inviteIds: [jonas] }))).toBe('notAllowed');
    // Can only sent a request, that is not a friendship yet.
    expect(await errorCode(store.createChallenge({ ...input, inviteIds: [can] }))).toBe('notAllowed');
    await store.blockUser(mia);
    expect(await errorCode(store.createChallenge({ ...input, inviteIds: [mia] }))).toBe('notAllowed');
    expect((await store.listChallenges()).map((v) => v.challenge.name)).not.toContain('Rad-Duell');
  });
});

describe('joining, leaving, deleting', () => {
  it('lets members leave and declines invitations the same way', async () => {
    const { store } = await setup(jonas);
    const proofWeek = await byName(store, 'Proof-Woche');
    const winterArc = await byName(store, 'Winter Arc');
    await store.leaveChallenge(proofWeek.challenge.id);
    await store.leaveChallenge(winterArc.challenge.id);
    expect((await store.listChallenges()).map((v) => v.challenge.name)).toEqual(['Kilometer-Krieg']);
    expect(await store.getChallenge(proofWeek.challenge.id)).toBeNull();
  });

  it('keeps the creator in and lets only the creator delete', async () => {
    const { store, as } = await setup(jonas);
    const own = await byName(store, 'Kilometer-Krieg');
    const others = await byName(store, 'Proof-Woche');
    expect(await errorCode(store.leaveChallenge(own.challenge.id))).toBe('notAllowed');
    expect(await errorCode(store.deleteChallenge(others.challenge.id))).toBe('notAllowed');

    await store.deleteChallenge(own.challenge.id);
    await as(lena);
    expect((await store.listChallenges()).map((v) => v.challenge.name)).not.toContain('Kilometer-Krieg');
  });

  it('joining twice keeps the first join time', async () => {
    const { store, setNow } = await setup(jonas);
    const id = (await byName(store, 'Winter Arc')).challenge.id;
    await store.joinChallenge(id);
    setNow('2026-12-10T13:00:00Z');
    await store.joinChallenge(id);
    expect((await store.getChallenge(id))?.membership).toBe('joined');
    expect(await errorCode(store.joinChallenge('no-such-challenge'))).toBe('notFound');
  });

  it('treats members stored before invitations existed as joined', async () => {
    const { storage } = await setup(jonas);
    const db = JSON.parse(storage.data.get('proof:db:v1')!) as Database;
    for (const m of db.challengeMembers) delete (m as Partial<typeof m>).joinedAt;
    storage.data.set('proof:db:v1', JSON.stringify(db));

    const reloaded = new LocalDataStore(storage, { clock: () => START });
    await reloaded.init();
    await reloaded.signInAsTestUser(jonas);
    expect((await reloaded.listChallenges()).every((v) => v.membership === 'joined')).toBe(true);
  });
});
