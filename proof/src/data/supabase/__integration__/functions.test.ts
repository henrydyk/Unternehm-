import { FunctionsHttpError } from '@supabase/supabase-js';
import { describe, expect, inject, it } from 'vitest';

import { CHECKIN_SCENARIOS, GPS_SCENARIOS, TEST_PITCH } from '@/dev/testRoutes';
import { simulateWorkout } from '@/dev/testWorkouts';
import type { ActivitySubmission } from '@/verification/submission';

import { adminClient, localClient, signedUpClient } from './local';

function run(now = Date.now()): ActivitySubmission {
  const { sport, startedAt, endedAt, points } = GPS_SCENARIOS.runValid(now);
  return { source: 'gps', sport, startedAt, endedAt, points };
}

async function errorOf(promise: Promise<{ error: unknown }>): Promise<{ status: number; body: unknown }> {
  const { error } = await promise;
  if (!(error instanceof FunctionsHttpError)) throw new Error(`expected an HTTP error, got ${String(error)}`);
  return { status: error.context.status, body: await error.context.json() };
}

describe('verify-activity', () => {
  it('verifies a valid run, stores the trimmed route and the private raw track', async () => {
    const { client, userId } = await signedUpClient('fn.run');
    const { data, error } = await client.functions.invoke('verify-activity', { body: run() });
    expect(error).toBeNull();
    expect(data.activity).toMatchObject({ user_id: userId, sport: 'run', source: 'gps', status: 'verified' });
    expect(data.activity.verified_at).not.toBeNull();
    expect(data.activity.distance_m).toBeGreaterThan(5000);

    const route = await client.from('tracks_public').select('polyline').eq('activity_id', data.activity.id).single();
    expect(route.data!.polyline.length).toBeGreaterThan(10);
    const raw = await client.from('tracks_raw').select('expires_at').eq('activity_id', data.activity.id).single();
    const days = (Date.parse(raw.data!.expires_at) - Date.now()) / 86_400_000;
    expect(days).toBeGreaterThan(6.9);
    expect(days).toBeLessThan(7.1);
  });

  it("judges with the server's clock", async () => {
    const { client } = await signedUpClient('fn.clock');
    const { data } = await client.functions.invoke('verify-activity', { body: run(Date.now() + 60 * 60_000) });
    expect(data.activity.status).toBe('rejected');
    expect(data.activity.reject_reasons).toEqual([{ code: 'time_mismatch' }]);
    expect(data.activity.verified_at).toBeNull();
  });

  it('checks a check-in against the stored pitch, not the polygon the phone sent', async () => {
    const { client } = await signedUpClient('fn.team');
    const { venue, startedAt, endedAt, pings } = CHECKIN_SCENARIOS.teamValid(Date.now());
    const honest = await client.functions.invoke('verify-activity', {
      body: { source: 'checkin', sport: 'team', venue, startedAt, endedAt, pings },
    });
    expect(honest.data.activity.status).toBe('verified');
    expect(honest.data.activity.venue_id).not.toBeNull();

    // Same pings, but the phone claims the pitch is 2 km away, around them.
    const { pings: farPings } = CHECKIN_SCENARIOS.teamOutside(Date.now());
    const faked = await client.functions.invoke('verify-activity', {
      body: {
        source: 'checkin',
        sport: 'team',
        venue: { ...TEST_PITCH, polygon: farPings.slice(0, 3).map((p) => [p.lng, p.lat]) },
        startedAt,
        endedAt,
        pings: farPings,
      },
    });
    expect(faked.data.activity.status).toBe('rejected');
    expect(faked.data.activity.reject_reasons[0].code).toBe('checkin_outside');
  });

  it('hikes and swims; climbing only counts where OpenStreetMap says climbing', async () => {
    const { client } = await signedUpClient('fn.more');
    const hike = GPS_SCENARIOS.hikeValid(Date.now());
    const hiked = await client.functions.invoke('verify-activity', {
      body: { source: 'gps', sport: 'hike', startedAt: hike.startedAt, endedAt: hike.endedAt, points: hike.points },
    });
    expect(hiked.data.activity).toMatchObject({ sport: 'hike', status: 'verified' });

    const workout = simulateWorkout('valid', Date.now(), 'swim');
    const swum = await client.functions.invoke('verify-activity', { body: { source: 'health', sport: 'swim', workout } });
    expect(swum.data.activity).toMatchObject({ sport: 'swim', status: 'verified', distance_m: 1900 });

    // The local test pitch is a football pitch, not a climbing gym.
    const { venue, startedAt, endedAt, pings } = CHECKIN_SCENARIOS.teamValid(Date.now());
    const climbed = await client.functions.invoke('verify-activity', {
      body: { source: 'checkin', sport: 'climb', venue, startedAt, endedAt, pings },
    });
    expect(climbed.data.activity.status).toBe('rejected');
    expect(climbed.data.activity.reject_reasons).toEqual([{ code: 'venue_unknown' }]);
  });

  it('refuses broken input, callers without a profile and strangers', async () => {
    const { client } = await signedUpClient('fn.bad');
    const bad = await errorOf(client.functions.invoke('verify-activity', { body: { source: 'gps', sport: 'run' } }));
    expect(bad).toMatchObject({ status: 400, body: { error: 'invalid_input' } });

    const noProfile = localClient();
    await noProfile.auth.signInAnonymously();
    const refused = await errorOf(noProfile.functions.invoke('verify-activity', { body: run() }));
    expect(refused).toMatchObject({ status: 403, body: { error: 'no_profile' } });

    // Small body: the gateway answers 401 before reading it.
    const stranger = await errorOf(localClient().functions.invoke('verify-activity', { body: { source: 'gps' } }));
    expect(stranger.status).toBe(401);
  });

  it('is the only way to create activities', async () => {
    const { client, userId } = await signedUpClient('fn.cheat');
    const insert = await client.from('activities').insert({
      user_id: userId,
      sport: 'run',
      source: 'gps',
      started_at: new Date().toISOString(),
      ended_at: new Date().toISOString(),
      duration_s: 1,
      status: 'verified',
      verified_at: new Date().toISOString(),
    });
    expect(insert.error?.code).toBe('42501');
  });
});

describe('delete-account', () => {
  it('deletes photos, reports about the user, and the user with everything they made', async () => {
    const me = await signedUpClient('fn.gone');
    const friend = await signedUpClient('fn.stay');
    const activity = (await me.client.functions.invoke('verify-activity', { body: run() })).data.activity;
    const postId = crypto.randomUUID();
    const photo = new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xd9])], { type: 'image/jpeg' });
    for (const side of ['back', 'front']) {
      const up = await me.client.storage
        .from('proofs')
        .upload(`${me.userId}/${postId}/${side}.jpg`, photo, { contentType: 'image/jpeg' });
      expect(up.error).toBeNull();
    }
    const avatar = `${me.userId}/${crypto.randomUUID()}.jpg`;
    expect((await me.client.storage.from('avatars').upload(avatar, photo, { contentType: 'image/jpeg' })).error).toBeNull();
    expect((await me.client.from('profiles').update({ avatar_path: avatar }).eq('id', me.userId)).error).toBeNull();
    const post = await me.client.from('posts').insert({
      id: postId,
      activity_id: activity.id,
      user_id: me.userId,
      photo_back_path: `${me.userId}/${postId}/back.jpg`,
      photo_front_path: `${me.userId}/${postId}/front.jpg`,
    });
    expect(post.error).toBeNull();
    const report = await friend.client
      .from('reports')
      .insert({ reporter_id: friend.userId, target_type: 'profile', target_id: me.userId, reason: 'spam' });
    expect(report.error).toBeNull();

    const { data, error } = await me.client.functions.invoke('delete-account', { body: {} });
    expect(error).toBeNull();
    expect(data).toEqual({ deleted: true, photos: 3 });

    const admin = adminClient();
    expect((await admin.storage.from('proofs').list(`${me.userId}/${postId}`)).data).toEqual([]);
    expect((await admin.storage.from('avatars').list(me.userId)).data).toEqual([]);
    expect((await admin.from('profiles').select('id').eq('id', me.userId)).data).toEqual([]);
    expect((await admin.from('activities').select('id').eq('user_id', me.userId)).data).toEqual([]);
    expect((await admin.from('posts').select('id').eq('id', postId)).data).toEqual([]);
    expect((await admin.from('reports').select('id').eq('target_id', me.userId)).data).toEqual([]);
    expect((await admin.auth.admin.getUserById(me.userId)).data.user).toBeNull();
    expect((await admin.from('profiles').select('id').eq('id', friend.userId)).data).toHaveLength(1);
  });
});

describe('moderation', () => {
  it('lets only moderators review reports, without naming reporters, and dismiss, remove or delete', async () => {
    const admin = adminClient();
    const mod = await signedUpClient('fn.mod');
    const author = await signedUpClient('fn.bad');
    const reporter = await signedUpClient('fn.rep');
    const invoke = (body: object) => mod.client.functions.invoke('moderation', { body });

    const activity = (await author.client.functions.invoke('verify-activity', { body: run() })).data.activity;
    const postId = crypto.randomUUID();
    const photo = new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xd9])], { type: 'image/jpeg' });
    for (const side of ['back', 'front']) {
      const up = await author.client.storage
        .from('proofs')
        .upload(`${author.userId}/${postId}/${side}.jpg`, photo, { contentType: 'image/jpeg' });
      expect(up.error).toBeNull();
    }
    const post = await author.client.from('posts').insert({
      id: postId,
      activity_id: activity.id,
      user_id: author.userId,
      photo_back_path: `${author.userId}/${postId}/back.jpg`,
      photo_front_path: `${author.userId}/${postId}/front.jpg`,
    });
    expect(post.error).toBeNull();
    const comments = await author.client
      .from('comments')
      .insert([
        { post_id: postId, user_id: author.userId, text: 'harmlos' },
        { post_id: postId, user_id: author.userId, text: 'Spam Spam Spam' },
      ])
      .select('id, text');
    expect(comments.error).toBeNull();
    const harmless = comments.data!.find((c) => c.text === 'harmlos')!.id;
    const spam = comments.data!.find((c) => c.text !== 'harmlos')!.id;
    const reports = await reporter.client.from('reports').insert([
      { reporter_id: reporter.userId, target_type: 'post', target_id: postId, reason: 'fake_activity' },
      { reporter_id: reporter.userId, target_type: 'comment', target_id: harmless, reason: 'spam' },
      { reporter_id: reporter.userId, target_type: 'comment', target_id: spam, reason: 'spam' },
      { reporter_id: reporter.userId, target_type: 'profile', target_id: author.userId, reason: 'harassment' },
    ]);
    expect(reports.error).toBeNull();

    // Not a moderator: nothing.
    expect((await reporter.client.rpc('is_moderator')).data).toBe(false);
    expect((await errorOf(reporter.client.functions.invoke('moderation', { body: { action: 'queue' } }))).status).toBe(403);

    expect((await admin.from('moderators').insert({ user_id: mod.userId })).error).toBeNull();
    expect((await mod.client.rpc('is_moderator')).data).toBe(true);

    const queue = await invoke({ action: 'queue' });
    expect(queue.error).toBeNull();
    expect(JSON.stringify(queue.data)).not.toContain(reporter.userId);
    type Item = {
      targetType: string;
      targetId: string;
      reportCount: number;
      author: { id: string; username: string } | null;
      post: { sport: string; photos: { back: string } } | null;
      comment: { text: string } | null;
    };
    const mine = (queue.data.items as Item[]).filter((i) => i.author?.id === author.userId);
    expect(mine.map((i) => i.targetType).sort()).toEqual(['comment', 'comment', 'post', 'profile']);
    const reportedPost = mine.find((i) => i.targetType === 'post')!;
    expect(reportedPost.post?.sport).toBe('run');
    expect(reportedPost.author?.username).toBe(author.username);
    expect(reportedPost.post!.photos.back).toMatch(/^\/storage\/v1\/object\/sign\/proofs\//);
    expect((await fetch(inject('localStack').url + reportedPost.post!.photos.back)).status).toBe(200);
    expect(mine.find((i) => i.targetId === spam)?.comment?.text).toBe('Spam Spam Spam');

    // Only reported things, never one's own account.
    const unreported = await errorOf(invoke({ action: 'dismiss', targetType: 'post', targetId: crypto.randomUUID() }));
    expect(unreported.status).toBe(404);
    expect((await errorOf(invoke({ action: 'deleteAccount', userId: mod.userId }))).status).toBe(403);
    expect((await errorOf(invoke({ action: 'remove', targetType: 'profile', targetId: author.userId }))).status).toBe(400);

    // No violation: the comment stays, the report is closed.
    expect((await invoke({ action: 'dismiss', targetType: 'comment', targetId: harmless })).error).toBeNull();
    expect((await admin.from('comments').select('id').eq('id', harmless)).data).toHaveLength(1);
    const closed = await admin.from('reports').select('resolution, resolved_by').eq('target_id', harmless).single();
    expect(closed.data).toEqual({ resolution: 'dismissed', resolved_by: mod.userId });
    // Reporters see the outcome of their report.
    const own = await reporter.client.from('reports').select('resolution').eq('target_id', harmless).single();
    expect(own.data).toEqual({ resolution: 'dismissed' });

    // Remove a comment, then the post with its photos.
    expect((await invoke({ action: 'remove', targetType: 'comment', targetId: spam })).error).toBeNull();
    expect((await admin.from('comments').select('id').eq('id', spam)).data).toEqual([]);
    expect((await invoke({ action: 'remove', targetType: 'post', targetId: postId })).error).toBeNull();
    expect((await admin.from('posts').select('id').eq('id', postId)).data).toEqual([]);
    expect((await admin.storage.from('proofs').list(`${author.userId}/${postId}`)).data).toEqual([]);
    expect((await admin.from('reports').select('resolution').eq('target_id', postId).single()).data).toEqual({
      resolution: 'removed',
    });
    expect((await errorOf(invoke({ action: 'remove', targetType: 'post', targetId: postId }))).status).toBe(404);

    // The profile report is still open: the account can be deleted.
    expect((await invoke({ action: 'deleteAccount', userId: author.userId })).error).toBeNull();
    expect((await admin.auth.admin.getUserById(author.userId)).data.user).toBeNull();
    expect((await admin.from('reports').select('id').eq('target_id', author.userId)).data).toEqual([]);
    expect((await admin.from('profiles').select('id').eq('id', reporter.userId)).data).toHaveLength(1);
  });
});
