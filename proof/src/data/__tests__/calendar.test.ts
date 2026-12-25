import { describe, expect, it } from 'vitest';

import { LocalDataStore } from '../local/LocalDataStore';
import { memoryPhotoStore } from '../photos';
import { SEED_USER_IDS } from '../seed';
import { memoryStorage } from './memoryStorage';

// Seed: lena–jonas are friends; sophie is a stranger to lena.
const { lena, jonas, sophie } = SEED_USER_IDS;
const START = new Date('2026-12-10T12:00:00Z');

async function setup() {
  const store = new LocalDataStore(memoryStorage(), { clock: () => START, photos: memoryPhotoStore() });
  await store.init();
  return { store, as: (userId: string) => store.signInAsTestUser(userId) };
}

describe('proof calendar', () => {
  it('days with a proof, private ones too, for me and friends only', async () => {
    const { store, as } = await setup();
    await as(lena);
    // Lena's seed proofs: 0.8 h, 27 h and 50 h before START.
    expect(await store.getProofDays(lena, '2026-12-01')).toEqual(['2026-12-08', '2026-12-09', '2026-12-10']);
    expect(await store.getProofDays(lena, '2026-12-09')).toEqual(['2026-12-09', '2026-12-10']);
    const [newest] = await store.getPostsOfUser(lena);
    await store.setPostVisibility(newest!.post.id, 'private');

    await as(jonas);
    expect(await store.getProofDays(lena, '2026-12-01')).toEqual(['2026-12-08', '2026-12-09', '2026-12-10']);

    await as(sophie);
    expect(await store.getProofDays(lena, '2026-12-01')).toEqual([]);
  });
});
