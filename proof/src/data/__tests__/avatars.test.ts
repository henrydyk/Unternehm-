import { describe, expect, it } from 'vitest';

import { LocalDataStore } from '../local/LocalDataStore';
import { memoryPhotoStore } from '../photos';
import { SEED_USER_IDS } from '../seed';
import { memoryStorage } from './memoryStorage';

const START = new Date('2026-12-10T12:00:00Z');
// Seed: Lena and Jonas are friends, Sophie is a stranger to Jonas.
const { lena, jonas, sophie } = SEED_USER_IDS;

async function setup() {
  const photos = memoryPhotoStore();
  const store = new LocalDataStore(memoryStorage(), { clock: () => START, photos });
  await store.init();
  return { store, photos, as: (user: string) => store.signInAsTestUser(user) };
}

describe('profile picture', () => {
  it('shows my picture to me and friends, never to strangers', async () => {
    const { store, as } = await setup();
    await as(jonas);
    expect((await store.getMyProfile())?.avatarUrl).toBeNull();
    const me = await store.setAvatar('file:///picked.jpg');
    expect(me.avatarUrl).toBe('file:///picked.jpg');

    await as(lena);
    expect((await store.getProfile(jonas))?.avatarUrl).toBe('file:///picked.jpg');
    expect((await store.listFriends()).find((f) => f.id === jonas)?.avatarUrl).toBe('file:///picked.jpg');
    const fromJonas = (await store.getFeed()).find((i) => i.author.id === jonas);
    expect(fromJonas?.author.avatarUrl).toBe('file:///picked.jpg');

    await as(sophie);
    expect(await store.getProfile(jonas)).toBeNull();
    for (const item of await store.getPostsOfUser(jonas)) expect(item.author.avatarUrl).toBeNull();
    expect(await store.getUser(jonas)).not.toHaveProperty('avatarUrl');
  });

  it('replaces and removes the file', async () => {
    const { store, photos, as } = await setup();
    await as(jonas);
    await store.setAvatar('file:///one.jpg');
    await store.setAvatar('file:///two.jpg');
    const files = [...photos.files.keys()].filter((p) => p.startsWith('avatars/'));
    expect(files).toHaveLength(1);
    expect(files[0]).toMatch(new RegExp(`^avatars/${jonas}/[0-9a-f-]+\\.jpg$`));
    expect((await store.removeAvatar()).avatarUrl).toBeNull();
    expect([...photos.files.keys()].some((p) => p.startsWith('avatars/'))).toBe(false);
  });

  it('goes with the account', async () => {
    const { store, photos, as } = await setup();
    await as(jonas);
    await store.setAvatar('file:///one.jpg');
    await store.deleteAccount();
    expect([...photos.files.keys()].some((p) => p.startsWith('avatars/'))).toBe(false);
  });
});
