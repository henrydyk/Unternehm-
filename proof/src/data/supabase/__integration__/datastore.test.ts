import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { GPS_SCENARIOS } from '@/dev/testRoutes';
import { addDays, berlinDate, weekStartOf } from '@/verification/time';

import { DataStoreError } from '../../DataStore';
import { SupabaseDataStore } from '../SupabaseDataStore';
import { adminClient, localClient, uniqueUsername } from './local';

/** Smallest thing that looks like a JPEG (start and end markers). */
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]).buffer;

function store(): SupabaseDataStore {
  return new SupabaseDataStore(localClient(), { readPhoto: async () => JPEG });
}

async function onboarded(prefix: string): Promise<{ ds: SupabaseDataStore; id: string; username: string }> {
  const ds = store();
  await ds.init();
  const username = uniqueUsername(prefix);
  const profile = await ds.createProfile({ username, birthdate: '1999-03-14', favoriteSports: ['run', 'gym'] });
  return { ds, id: profile.id, username };
}

async function verifiedRun(ds: SupabaseDataStore) {
  const { sport, startedAt, endedAt, points } = GPS_SCENARIOS.runValid(Date.now());
  return ds.submitActivity({ source: 'gps', sport, startedAt, endedAt, points });
}

const code = async (promise: Promise<unknown>) => {
  try {
    await promise;
    return 'resolved';
  } catch (error) {
    return error instanceof DataStoreError ? error.code : String(error);
  }
};

describe('SupabaseDataStore', () => {
  let lena: Awaited<ReturnType<typeof onboarded>>;
  let jonas: Awaited<ReturnType<typeof onboarded>>;
  let sophie: Awaited<ReturnType<typeof onboarded>>;

  beforeAll(async () => {
    [lena, jonas, sophie] = await Promise.all([onboarded('ds.lena'), onboarded('ds.jonas'), onboarded('ds.sophie')]);
  });

  afterAll(async () => {
    for (const user of [jonas, sophie]) {
      if (user.ds.getSessionUserId()) await user.ds.deleteAccount();
    }
  });

  it('onboards with an anonymous account and keeps the birthdate private', async () => {
    expect(lena.ds.getSessionUserId()).toBe(lena.id);
    const me = await lena.ds.getMyProfile();
    expect(me).toMatchObject({ username: lena.username, birthdate: '1999-03-14', favoriteSports: ['run', 'gym'] });
    expect(await lena.ds.isUsernameAvailable(lena.username)).toBe(false);
    expect(await lena.ds.isUsernameAvailable(uniqueUsername('ds.free'))).toBe(true);

    const fresh = store();
    await fresh.init();
    expect(fresh.getSessionUserId()).toBeNull();
    expect(await code(fresh.createProfile({ username: lena.username, birthdate: '2000-01-01', favoriteSports: [] }))).toBe(
      'usernameTaken',
    );
    // The broken-off onboarding keeps its anonymous session for the next try.
    expect(fresh.getSessionUserId()).toBeNull();
    const retry = await fresh.createProfile({
      username: uniqueUsername('ds.retry'),
      birthdate: '2000-01-01',
      favoriteSports: [],
    });
    expect(fresh.getSessionUserId()).toBe(retry.id);
    await fresh.deleteAccount();
    expect(fresh.getSessionUserId()).toBeNull();
  });

  it('makes friends by exact username, with requests in both directions', async () => {
    const found = await lena.ds.findUserByUsername(`  ${jonas.username.toUpperCase()} `);
    expect(found).toEqual({ id: jonas.id, username: jonas.username, relation: 'none' });
    expect(await lena.ds.findUserByUsername(lena.username)).toBeNull();

    expect(await lena.ds.sendFriendRequest(jonas.id)).toBe('outgoing');
    expect(await lena.ds.sendFriendRequest(jonas.id)).toBe('outgoing');
    expect(await jonas.ds.listFriendRequests()).toEqual([
      expect.objectContaining({ userId: lena.id, username: lena.username, direction: 'incoming' }),
    ]);
    // Asking back accepts.
    expect(await jonas.ds.sendFriendRequest(lena.id)).toBe('friends');
    expect((await lena.ds.listFriends()).map((f) => f.id)).toEqual([jonas.id]);
    expect(await lena.ds.getProfile(jonas.id)).toMatchObject({ username: jonas.username });
    expect(await lena.ds.getProfile(sophie.id)).toBeNull();

    await sophie.ds.sendFriendRequest(lena.id);
    await lena.ds.removeFriendship(sophie.id);
    expect(await lena.ds.listFriendRequests()).toEqual([]);
  });

  it('sets a profile picture that friends see and strangers do not', async () => {
    const admin = adminClient();
    const files = async () => (await admin.storage.from('avatars').list(lena.id)).data?.map((f) => f.name) ?? [];
    const first = await lena.ds.setAvatar('file:///avatar-1.jpg');
    expect(first.avatarUrl).toContain('/object/sign/avatars/');
    expect((await jonas.ds.getProfile(lena.id))?.avatarUrl).toContain('/object/sign/avatars/');
    expect((await jonas.ds.listFriends()).find((f) => f.id === lena.id)?.avatarUrl).toContain('/object/sign/avatars/');
    // Strangers: no profile, and Storage refuses the file itself.
    expect(await sophie.ds.getProfile(lena.id)).toBeNull();
    const path = (await files())[0];
    expect(path).toBeDefined();
    const stranger = await localClient().storage.from('avatars').createSignedUrl(`${lena.id}/${path}`, 60);
    expect(stranger.data?.signedUrl).toBeUndefined();

    // A new picture replaces the file; removing deletes it.
    const second = await lena.ds.setAvatar('file:///avatar-2.jpg');
    expect(second.avatarUrl).not.toBe(first.avatarUrl);
    expect(await files()).toHaveLength(1);
    expect((await lena.ds.removeAvatar()).avatarUrl).toBeNull();
    expect(await files()).toEqual([]);
    await lena.ds.setAvatar('file:///avatar-3.jpg');
  });

  it('verifies on the server, posts with photos, and shows friends the post', async () => {
    const activity = await verifiedRun(lena.ds);
    expect(activity).toMatchObject({ userId: lena.id, status: 'verified', rejectReasons: [] });
    expect((await lena.ds.getPublicRoute(activity.id))!.length).toBeGreaterThan(10);

    let arrived = 0;
    const unsubscribe = jonas.ds.subscribeToFeed(() => {
      arrived += 1;
    });
    await new Promise((resolve) => setTimeout(resolve, 1500)); // channel joins

    const item = await lena.ds.createPost({ activityId: activity.id, photoBackUri: 'file:///b.jpg', photoFrontUri: 'file:///f.jpg', visibility: 'friends' });
    expect(item.post.photoBackPath).toBe(`${lena.id}/${item.post.id}/back.jpg`);
    const photo = await fetch(item.photos.back);
    expect(photo.status).toBe(200);
    expect(new Uint8Array(await photo.arrayBuffer())).toEqual(new Uint8Array(JPEG));
    expect((await lena.ds.getMyProfile())!.streakCurrent).toBe(1);

    expect(await code(lena.ds.createPost({ activityId: activity.id, photoBackUri: 'a', photoFrontUri: 'b', visibility: 'friends' }))).toBe(
      'alreadyPosted',
    );

    const feed = await jonas.ds.getFeed();
    expect(feed.map((f) => f.post.id)).toContain(item.post.id);
    const seen = feed.find((f) => f.post.id === item.post.id)!;
    expect(seen.author.username).toBe(lena.username);
    expect(seen.route!.length).toBeGreaterThan(10);
    expect((await fetch(seen.photos.front)).status).toBe(200);
    expect(await sophie.ds.getFeed()).toEqual([]);
    expect(await sophie.ds.getPost(item.post.id)).toBeNull();
    expect((await jonas.ds.getPostOfActivity(activity.id))!.post.id).toBe(item.post.id);

    for (let i = 0; i < 20 && arrived === 0; i++) await new Promise((resolve) => setTimeout(resolve, 250));
    unsubscribe();
    expect(arrived).toBe(1);
  });

  it('reacts and comments; the post owner may delete comments', async () => {
    const [post] = await lena.ds.getPostsOfUser(lena.id);
    const postId = post!.post.id;
    expect(await jonas.ds.toggleReaction(postId, '🔥')).toEqual([{ emoji: '🔥', count: 1, mine: true }]);
    expect(await jonas.ds.toggleReaction(postId, '🔥')).toEqual([]);
    await jonas.ds.toggleReaction(postId, '💪');

    const comment = await jonas.ds.addComment(postId, '  stark!  ');
    expect(comment.comment.text).toBe('stark!');
    expect(await code(jonas.ds.addComment(postId, '   '))).toBe('commentInvalid');
    expect(await code(sophie.ds.addComment(postId, 'hi'))).toBe('notFound');

    const asLena = await lena.ds.getComments(postId);
    expect(asLena).toEqual([expect.objectContaining({ canDelete: true, author: expect.objectContaining({ id: jonas.id }) })]);
    const item = await lena.ds.getPost(postId);
    expect(item!.commentCount).toBe(1);
    expect(item!.reactions).toEqual([{ emoji: '💪', count: 1, mine: false }]);
    await lena.ds.deleteComment(comment.comment.id);
    expect(await jonas.ds.getComments(postId)).toEqual([]);

    await jonas.ds.report({ targetType: 'post', targetId: postId, reason: 'spam' });
    expect(await code(lena.ds.report({ targetType: 'post', targetId: postId, reason: 'spam' }))).toBe('notAllowed');
  });

  it('reacts live with a selfie; one per person, the owner may remove it', async () => {
    const [post] = await lena.ds.getPostsOfUser(lena.id);
    const postId = post!.post.id;
    const admin = adminClient();
    const files = async () => (await admin.storage.from('reactions').list(`${jonas.id}/${postId}`)).data ?? [];

    const first = await jonas.ds.setLiveReaction(postId, 'file:///selfie-1.jpg');
    expect(first).toEqual([expect.objectContaining({ user: expect.objectContaining({ id: jonas.id }), canDelete: true })]);
    expect((await fetch(first[0]!.photoUrl)).status).toBe(200);
    const second = await jonas.ds.setLiveReaction(postId, 'file:///selfie-2.jpg');
    expect(second).toHaveLength(1);
    expect(await files()).toHaveLength(1);
    expect(await code(jonas.ds.setLiveReaction(postId, 'seed://x/run/0/front'))).toBe('notAllowed');
    expect(await code(sophie.ds.setLiveReaction(postId, 'file:///s.jpg'))).toBe('notFound');

    const asOwner = (await lena.ds.getPost(postId))!.liveReactions;
    expect(asOwner).toEqual([expect.objectContaining({ canDelete: true })]);
    expect(await lena.ds.removeLiveReaction(postId, jonas.id)).toEqual([]);
    expect(await files()).toEqual([]);
    await jonas.ds.setLiveReaction(postId, 'file:///selfie-3.jpg');
  });

  it('posts public, friends or private, and changes it later', async () => {
    expect((await lena.ds.getMyProfile())!.defaultPostVisibility).toBe('friends');
    await lena.ds.setDefaultPostVisibility('public');
    expect((await lena.ds.getMyProfile())!.defaultPostVisibility).toBe('public');
    expect(await jonas.ds.getProfile(lena.id)).not.toHaveProperty('defaultPostVisibility');

    const activity = await verifiedRun(lena.ds);
    const { post } = await lena.ds.createPost({
      activityId: activity.id,
      photoBackUri: 'file:///b.jpg',
      photoFrontUri: 'file:///f.jpg',
      visibility: 'public',
    });
    expect(post.visibility).toBe('public');
    expect(post.records).toEqual([]); // the same route as her first proof: no record

    // Sophie is a stranger: the public post is on Lena's profile, not in her feed.
    expect((await sophie.ds.getFeed()).map((f) => f.post.id)).not.toContain(post.id);
    expect(await sophie.ds.getProfile(lena.id)).toBeNull();
    expect(await sophie.ds.getUser(lena.id)).toEqual({ id: lena.id, username: lena.username, relation: 'none' });
    const onProfile = await sophie.ds.getPostsOfUser(lena.id);
    expect(onProfile.map((f) => f.post.id)).toEqual([post.id]);
    // Lena has a picture, but strangers see the name only.
    expect(onProfile[0]!.author).toEqual({ id: lena.id, username: lena.username, avatarUrl: null });
    expect(onProfile[0]!.canInteract).toBe(false);
    expect(onProfile[0]!.route!.length).toBeGreaterThan(10);
    // Discover: Sophie finds it there; Jonas, a friend, too, and he may react.
    const discovered = (await sophie.ds.getDiscover()).find((f) => f.post.id === post.id);
    expect(discovered?.canInteract).toBe(false);
    expect((await jonas.ds.getDiscover()).find((f) => f.post.id === post.id)?.canInteract).toBe(true);
    expect((await lena.ds.getDiscover()).map((f) => f.post.id)).not.toContain(post.id);
    // Personal bests: a tie goes to Lena's first run; Sophie sees only the public one.
    const lenaBests = await lena.ds.getPersonalBests(lena.id);
    expect(lenaBests.length).toBeGreaterThan(0);
    expect(lenaBests.every((b) => b.postId !== post.id)).toBe(true);
    const sophieBests = await sophie.ds.getPersonalBests(lena.id);
    expect(sophieBests.map((b) => b.kind)).toEqual(lenaBests.map((b) => b.kind));
    expect(sophieBests.every((b) => b.postId === post.id)).toBe(true);
    expect((await fetch(onProfile[0]!.photos.back)).status).toBe(200);
    expect(await code(sophie.ds.toggleReaction(post.id, '🔥'))).toBe('notAllowed');
    expect(await code(sophie.ds.addComment(post.id, 'hi'))).toBe('notAllowed');

    // Private: only Lena. Back to friends: Jonas again, still not Sophie.
    await lena.ds.setPostVisibility(post.id, 'private');
    expect(await jonas.ds.getPost(post.id)).toBeNull();
    expect(await jonas.ds.getActivity(activity.id)).toBeNull();
    expect(await sophie.ds.getPostsOfUser(lena.id)).toEqual([]);
    expect((await sophie.ds.getDiscover()).map((f) => f.post.id)).not.toContain(post.id);
    expect(await sophie.ds.getPersonalBests(lena.id)).toEqual([]);
    // The calendar: a private proof is still a day for friends, strangers get nothing.
    const today = berlinDate(new Date());
    expect(await jonas.ds.getProofDays(lena.id, today)).toEqual([today]);
    expect(await sophie.ds.getProofDays(lena.id, today)).toEqual([]);
    expect(await code(jonas.ds.setPostVisibility(post.id, 'public'))).toBe('notFound');
    expect((await lena.ds.getPost(post.id))!.post.visibility).toBe('private');

    await lena.ds.setPostVisibility(post.id, 'friends');
    expect((await jonas.ds.getFeed()).map((f) => f.post.id)).toContain(post.id);
    expect(await code(jonas.ds.setPostVisibility(post.id, 'public'))).toBe('notAllowed');
    expect(await sophie.ds.getPost(post.id)).toBeNull();
  });

  it('runs a weekly challenge with invitations', async () => {
    const weekStart = weekStartOf(berlinDate(new Date()));
    const created = await lena.ds.createChallenge({
      name: '  Wer läuft mehr? ',
      metric: 'distance',
      weekStart,
      inviteIds: [jonas.id],
    });
    expect(created).toMatchObject({ isCreator: true, membership: 'joined', invitedCount: 1 });
    expect(created.challenge.name).toBe('Wer läuft mehr?');
    expect(created.leaderboard).toEqual([expect.objectContaining({ userId: lena.id, rank: 1, isMe: true })]);
    expect(created.leaderboard[0]!.value).toBeGreaterThan(5000);
    expect(await code(lena.ds.createChallenge({ name: 'x', metric: 'proofs', weekStart, inviteIds: [sophie.id] }))).toBe(
      'notAllowed',
    );

    const invited = await jonas.ds.getChallenge(created.challenge.id);
    expect(invited).toMatchObject({ membership: 'invited', leaderboard: [], creatorUsername: lena.username });
    await jonas.ds.joinChallenge(created.challenge.id);
    await jonas.ds.joinChallenge(created.challenge.id);
    const joined = (await jonas.ds.listChallenges()).find((c) => c.challenge.id === created.challenge.id)!;
    expect(joined.leaderboard.map((r) => r.username)).toEqual([lena.username, jonas.username]);
    expect(await code(jonas.ds.deleteChallenge(created.challenge.id))).toBe('notAllowed');
    expect(await code(lena.ds.leaveChallenge(created.challenge.id))).toBe('notAllowed');
    await jonas.ds.leaveChallenge(created.challenge.id);
    expect(await jonas.ds.getChallenge(created.challenge.id)).toBeNull();
    await lena.ds.deleteChallenge(created.challenge.id);
    expect(await lena.ds.listChallenges()).toEqual([]);
  });

  it('runs a sponsored challenge: the server counts, the code comes at the goal, strangers stay a number', async () => {
    const admin = adminClient();
    const today = berlinDate(new Date());
    const insert = (row: Record<string, unknown>) =>
      admin
        .from('sponsored_challenges')
        .insert({ sponsor_name: 'Testladen (Beispiel)', reward: '10 %', reward_code: 'TEST-10', ...row })
        .select('id')
        .single();
    const running = await insert({
      name: 'Test-Kilometer',
      metric: 'distance',
      sport: 'run',
      goal: 1000,
      starts_on: addDays(today, -1),
      ends_on: addDays(today, 5),
    });
    const ended = await insert({ name: 'Vorbei', metric: 'proofs', goal: 1, starts_on: addDays(today, -9), ends_on: addDays(today, -2) });
    expect(running.error ?? ended.error).toBeNull();
    const id = running.data!.id as string;
    try {
      const listed = (await lena.ds.listSponsoredChallenges()).find((v) => v.challenge.id === id)!;
      expect(listed).toMatchObject({ joined: false, myValue: null, myRank: null, participants: 0 });
      expect(JSON.stringify(listed)).not.toContain('TEST-10');
      expect(await code(lena.ds.claimSponsoredReward(id))).toBe('notAllowed');
      expect(await code(lena.ds.joinSponsoredChallenge(ended.data!.id as string))).toBe('notAllowed');

      await lena.ds.joinSponsoredChallenge(id);
      await lena.ds.joinSponsoredChallenge(id);
      await jonas.ds.joinSponsoredChallenge(id);
      await sophie.ds.joinSponsoredChallenge(id);
      const view = (await lena.ds.getSponsoredChallenge(id))!;
      // Lena posted a 6 km run earlier; Jonas (friend) has none; Sophie is a stranger.
      expect(view).toMatchObject({ joined: true, participants: 3, myRank: 1, claimed: false });
      expect(view.myValue).toBeGreaterThan(5000);
      expect(view.friends.map((r) => [r.username, r.isMe])).toEqual([
        [lena.username, true],
        [jonas.username, false],
      ]);
      expect(await lena.ds.claimSponsoredReward(id)).toBe('TEST-10');
      expect((await lena.ds.getSponsoredChallenge(id))!.claimed).toBe(true);
      expect(await code(jonas.ds.claimSponsoredReward(id))).toBe('goalNotReached');
      expect((await sophie.ds.getSponsoredChallenge(id))!.friends.map((r) => r.username)).toEqual([sophie.username]);
      await jonas.ds.leaveSponsoredChallenge(id);
      expect((await jonas.ds.getSponsoredChallenge(id))!).toMatchObject({ joined: false, participants: 2 });
    } finally {
      await admin.from('sponsored_challenges').delete().in('id', [id, ended.data!.id]);
    }
  });

  it('blocks: the friendship ends and nothing is visible either way', async () => {
    await jonas.ds.blockUser(lena.id);
    await jonas.ds.blockUser(lena.id);
    expect(await jonas.ds.getFeed()).toEqual([]);
    expect(await lena.ds.listFriends()).toEqual([]);
    expect(await jonas.ds.getProfile(lena.id)).toBeNull();
    expect((await jonas.ds.listBlockedUsers()).map((p) => p.username)).toEqual([lena.username]);
    expect(await lena.ds.findUserByUsername(jonas.username)).toBeNull();
    expect(await code(lena.ds.sendFriendRequest(jonas.id))).toBe('notFound');
    await jonas.ds.unblockUser(lena.id);
    expect(await jonas.ds.listBlockedUsers()).toEqual([]);
    expect(await jonas.ds.findUserByUsername(lena.username)).toMatchObject({ relation: 'none' });
  });

  it('rejects on the server and refuses posts for rejected activities', async () => {
    const { sport, startedAt, endedAt, points } = GPS_SCENARIOS.runValid(Date.now() + 60 * 60_000);
    const rejected = await sophie.ds.submitActivity({ source: 'gps', sport, startedAt, endedAt, points });
    expect(rejected.rejectReasons).toEqual([{ code: 'time_mismatch' }]);
    expect(await code(sophie.ds.createPost({ activityId: rejected.id, photoBackUri: 'a', photoFrontUri: 'b', visibility: 'friends' }))).toBe(
      'notVerified',
    );
    expect(await code(jonas.ds.createPost({ activityId: rejected.id, photoBackUri: 'a', photoFrontUri: 'b', visibility: 'friends' }))).toBe(
      'notFound',
    );
  });

  it('moderates: only moderators see the queue, photos load, reports close', async () => {
    const [mod, bad] = await Promise.all([onboarded('ds.mod'), onboarded('ds.bad')]);
    const activity = await verifiedRun(bad.ds);
    const item = await bad.ds.createPost({ activityId: activity.id, photoBackUri: 'file:///b.jpg', photoFrontUri: 'file:///f.jpg', visibility: 'public' });
    await sophie.ds.report({ targetType: 'post', targetId: item.post.id, reason: 'fake_activity' });
    await sophie.ds.report({ targetType: 'profile', targetId: bad.id, reason: 'spam' });

    expect(await sophie.ds.isModerator()).toBe(false);
    expect(await code(sophie.ds.getModerationQueue())).toBe('notAllowed');
    expect((await adminClient().from('moderators').insert({ user_id: mod.id })).error).toBeNull();
    expect(await mod.ds.isModerator()).toBe(true);

    const queue = (await mod.ds.getModerationQueue()).filter((i) => i.author?.id === bad.id);
    expect(queue.map((i) => i.targetType).sort()).toEqual(['post', 'profile']);
    const post = queue.find((i) => i.targetType === 'post')!;
    expect(post.reasons).toEqual([{ reason: 'fake_activity', count: 1 }]);
    expect(post.post).toMatchObject({ sport: 'run', visibility: 'public' });
    expect((await fetch(post.post!.photos.back)).status).toBe(200);

    await mod.ds.moderate({ action: 'remove', targetType: 'post', targetId: item.post.id });
    expect(await bad.ds.getPost(item.post.id)).toBeNull();
    await mod.ds.moderate({ action: 'dismiss', targetType: 'profile', targetId: bad.id });
    expect((await mod.ds.getModerationQueue()).filter((i) => i.author?.id === bad.id)).toEqual([]);
    expect(await code(mod.ds.moderate({ action: 'dismiss', targetType: 'profile', targetId: bad.id }))).toBe('notFound');
    expect(await code(mod.ds.moderate({ action: 'deleteAccount', userId: mod.id }))).toBe('notAllowed');

    await bad.ds.deleteAccount();
    await mod.ds.deleteAccount();
  });

  it('fills the inbox with what friends did on my proof, and who asks', async () => {
    const [pia, tom, uwe] = await Promise.all([onboarded('ds.pia'), onboarded('ds.tom'), onboarded('ds.uwe')]);
    await pia.ds.sendFriendRequest(tom.id);
    await tom.ds.acceptFriendRequest(pia.id);
    const activity = await verifiedRun(pia.ds);
    const item = await pia.ds.createPost({ activityId: activity.id, photoBackUri: 'file:///b.jpg', photoFrontUri: 'file:///f.jpg', visibility: 'friends' });
    await tom.ds.toggleReaction(item.post.id, '🔥');
    await tom.ds.addComment(item.post.id, 'Stark!');
    await tom.ds.setLiveReaction(item.post.id, 'file:///s.jpg');
    await pia.ds.toggleReaction(item.post.id, '💪');
    await uwe.ds.sendFriendRequest(pia.id);

    const inbox = await pia.ds.getInbox();
    expect(inbox.map((i) => i.kind)).toEqual(['friendRequest', 'liveReaction', 'comment', 'reaction', 'friendAccepted']);
    expect(inbox[0]).toMatchObject({ actor: { id: uwe.id, username: uwe.username, avatarUrl: null } });
    expect(inbox.find((i) => i.kind === 'reaction')).toMatchObject({ emoji: '🔥', sport: 'run', postId: item.post.id, actor: { username: tom.username } });
    expect(inbox.find((i) => i.kind === 'comment')!.text).toBe('Stark!');
    expect(inbox.find((i) => i.kind === 'reaction')!.postCreatedAt).toBe(new Date(item.post.createdAt).toISOString());
    expect((await fetch(inbox.find((i) => i.kind === 'liveReaction')!.selfieUrl!)).status).toBe(200);
    expect(await tom.ds.getInbox()).toEqual([]);

    await tom.ds.removeFriendship(pia.id);
    expect((await pia.ds.getInbox()).map((i) => i.kind)).toEqual(['friendRequest']);
    await Promise.all([pia.ds.deleteAccount(), tom.ds.deleteAccount(), uwe.ds.deleteAccount()]);
  });

  it('deletes the account with everything in it', async () => {
    await lena.ds.deleteAccount();
    expect(lena.ds.getSessionUserId()).toBeNull();
    expect(await code(lena.ds.getFeed())).toBe('notSignedIn');
    expect(await jonas.ds.findUserByUsername(lena.username)).toBeNull();
    expect(await lena.ds.isUsernameAvailable(lena.username)).toBe(true);
    expect((await adminClient().storage.from('avatars').list(lena.id)).data).toEqual([]);
    // Jonas' live selfie on Lena's post goes with her account.
    expect((await adminClient().storage.from('reactions').list(jonas.id)).data).toEqual([]);
  });
});
