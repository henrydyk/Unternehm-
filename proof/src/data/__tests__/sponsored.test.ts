import { describe, expect, it } from 'vitest';

import { GPS_SCENARIOS } from '@/dev/testRoutes';
import { sponsoredPhase, sponsoredProgress, sponsoredRank, sponsoredValue } from '@/verification/sponsored';

import { DataStoreError } from '../DataStore';
import { LocalDataStore } from '../local/LocalDataStore';
import { memoryPhotoStore } from '../photos';
import { SEED_USER_IDS } from '../seed';
import { memoryStorage } from './memoryStorage';

const START = new Date('2026-12-10T12:00:00Z');
const { lena, jonas, mia, sophie } = SEED_USER_IDS;
const PHOTOS = { photoBackUri: 'file:///b.jpg', photoFrontUri: 'file:///f.jpg', visibility: 'private' } as const;

async function setup(clockMs = START.getTime()) {
  let nowMs = clockMs;
  const storage = memoryStorage();
  const store = new LocalDataStore(storage, { clock: () => new Date(nowMs), photos: memoryPhotoStore() });
  await store.init();
  await store.signInAsTestUser(lena);
  const list = await store.listSponsoredChallenges();
  const byName = (name: string) => list.find((v) => v.challenge.name === name)!;
  const run = async () => {
    const activity = await store.submitActivity({ source: 'gps', ...GPS_SCENARIOS.runValid(nowMs) });
    await store.createPost({ activityId: activity.id, ...PHOTOS });
  };
  return {
    store,
    storage,
    run,
    km: byName('25 km in 30 Tagen').challenge.id,
    week: byName('Eine Woche dranbleiben').challenge.id,
    boulder: byName('Boulder-Wochen').challenge.id,
    days: (d: number) => {
      nowMs += d * 86_400_000;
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

describe('sponsored challenges (local)', () => {
  it('lists running first, upcoming after, without the reward code', async () => {
    const { store } = await setup();
    const list = await store.listSponsoredChallenges();
    expect(list.map((v) => v.challenge.name)).toEqual([
      'Eine Woche dranbleiben',
      '25 km in 30 Tagen',
      'Boulder-Wochen',
    ]);
    expect(JSON.stringify(list)).not.toContain('BEISPIEL-');
    expect(list.every((v) => v.challenge.sponsorName.includes('Beispiel'))).toBe(true);
  });

  it('counts my runs in the period; strangers stay a number', async () => {
    const { store, km } = await setup();
    const view = (await store.getSponsoredChallenge(km))!;
    expect(view).toMatchObject({ joined: true, participants: 3, myRank: 1, claimed: false });
    expect(view.myValue).toBe(8420 + 5100 + 10300);
    // Jonas is a friend (rides: 0 m of running), Sophie a stranger to Lena.
    expect(view.friends.map((r) => [r.username, r.value, r.isMe])).toEqual([
      ['lena.laeuft', 23820, true],
      ['jonas_rad', 0, false],
    ]);
    expect(view.friends.some((r) => r.userId === sophie)).toBe(false);
  });

  it('before joining: no value, no rank, no friends board; joining shows what already counts', async () => {
    const { store, week } = await setup();
    const before = (await store.getSponsoredChallenge(week))!;
    expect(before).toMatchObject({ joined: false, myValue: null, myRank: null, friends: [], participants: 2 });
    await store.joinSponsoredChallenge(week);
    await store.joinSponsoredChallenge(week); // twice is fine
    const after = (await store.getSponsoredChallenge(week))!;
    expect(after).toMatchObject({ joined: true, participants: 3, myValue: 3 });
    // Mia (friend, 3 gym proofs) is on the board; Can is a friend too but has 2 proofs.
    expect(after.friends.map((r) => r.userId)).toContain(mia);
  });

  it('the code only once the goal is reached, counted by the store', async () => {
    const { store, km, run } = await setup();
    expect(await errorCode(store.claimSponsoredReward(km))).toBe('goalNotReached');
    await run(); // a private 6 km run counts too
    const view = (await store.getSponsoredChallenge(km))!;
    expect(view.myValue).toBeGreaterThanOrEqual(25_000);
    expect(await store.claimSponsoredReward(km)).toBe('BEISPIEL-LAUF15');
    expect((await store.getSponsoredChallenge(km))!.claimed).toBe(true);
  });

  it('no code without joining; leaving removes me', async () => {
    const { store, week, km } = await setup();
    expect(await errorCode(store.claimSponsoredReward(week))).toBe('notAllowed');
    await store.leaveSponsoredChallenge(km);
    expect((await store.getSponsoredChallenge(km))!).toMatchObject({ joined: false, participants: 2 });
  });

  it('a sport filter: only climbing counts for the bouldering challenge, which has not started', async () => {
    const { store, boulder, run } = await setup();
    await store.joinSponsoredChallenge(boulder);
    await run();
    expect((await store.getSponsoredChallenge(boulder))!.myValue).toBe(0);
  });

  it('after the end: no joining, listed 14 more days, then gone', async () => {
    const { store, week, days } = await setup();
    days(4); // the week challenge ended yesterday
    expect(await errorCode(store.joinSponsoredChallenge(week))).toBe('notAllowed');
    expect((await store.listSponsoredChallenges()).at(-1)?.challenge.id).toBe(week);
    days(14);
    expect(await store.getSponsoredChallenge(week)).toBeNull();
  });

  it('account deletion removes my memberships', async () => {
    const { store, km } = await setup();
    await store.deleteAccount();
    await store.signInAsTestUser(jonas);
    expect((await store.getSponsoredChallenge(km))!.participants).toBe(2);
  });

  it('data saved before sponsored challenges existed gets the examples', async () => {
    const { storage } = await setup();
    const key = [...storage.data.keys()].find((k) => (storage.data.get(k) ?? '').includes('"profiles"'))!;
    const old = JSON.parse(storage.data.get(key)!);
    delete old.sponsoredChallenges;
    delete old.sponsoredMembers;
    await storage.setItem(key, JSON.stringify(old));
    const store = new LocalDataStore(storage, { clock: () => START });
    await store.init();
    await store.signInAsTestUser(lena);
    expect(await store.listSponsoredChallenges()).toHaveLength(3);
  });
});

describe('sponsored rules', () => {
  const c = { startsOn: '2026-12-01', endsOn: '2026-12-31', metric: 'distance' as const, sport: 'run' };
  it('phase, value, rank and progress', () => {
    expect(sponsoredPhase(c, '2026-11-30')).toBe('upcoming');
    expect(sponsoredPhase(c, '2026-12-31')).toBe('running');
    expect(sponsoredPhase(c, '2027-01-01')).toBe('ended');
    const proof = (day: string, sport: string, distanceM: number) => ({ day, sport, distanceM, durationS: 60 });
    expect(
      sponsoredValue(c, [
        proof('2026-11-30', 'run', 5000),
        proof('2026-12-01', 'run', 4000),
        proof('2026-12-31', 'run', 3000),
        proof('2026-12-10', 'ride', 40000),
      ]),
    ).toBe(7000);
    expect(sponsoredRank(5, [9, 5, 5, 1])).toBe(2);
    expect(sponsoredProgress(30, 20)).toBe(1);
    expect(sponsoredProgress(5, 20)).toBe(0.25);
  });
});
