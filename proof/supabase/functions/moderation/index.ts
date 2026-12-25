/**
 * moderation: the review queue and what moderators can do with it. Only for
 * people in public.moderators (added in the SQL Editor). Body { action, … }:
 *
 *  - queue: open reports grouped per target (shared order, groupReports),
 *    with what was reported; photos as signed URL paths. Reporters stay anonymous.
 *  - dismiss { targetType, targetId }: no violation, the reports are closed.
 *  - remove { targetType: 'post' | 'comment', targetId }: the content goes
 *    (a post's photos and live reaction selfies first, Storage only deletes
 *    through its API), its reports are closed as 'removed'.
 *  - deleteAccount { userId }: deletes a reported account like
 *    delete-account (never one's own).
 *
 * Moderators only act on things with open reports.
 */
import { withSupabase } from '@supabase/server';

import { deleteUser, type Admin } from '../_shared/deleteUser.ts';
import { groupReports, type ReportTarget } from '../_shared/verification/moderation.ts';

const SIGNED_URL_SECONDS = 3600;
/** Oldest open reports read per queue (grouped down to MODERATION_QUEUE_LIMIT targets). */
const REPORT_SCAN = 2000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TARGETS: readonly ReportTarget[] = ['post', 'comment', 'profile'];

const fail = (status: number, error: string) => Response.json({ error }, { status });

/** Unwraps a supabase-js result. */
function must<T>(result: { data: T; error: unknown }): T {
  if (result.error) throw result.error;
  return result.data;
}

async function openReportCount(admin: Admin, targetType: ReportTarget, targetId: string): Promise<number> {
  const { count, error } = await admin
    .from('reports')
    .select('id', { count: 'exact', head: true })
    .is('resolved_at', null)
    .eq('target_type', targetType)
    .eq('target_id', targetId);
  if (error) throw error;
  return count ?? 0;
}

async function close(
  admin: Admin,
  moderatorId: string,
  resolution: 'removed' | 'dismissed',
  targetType: ReportTarget,
  targetIds: string[],
): Promise<void> {
  if (targetIds.length === 0) return;
  must(
    await admin
      .from('reports')
      .update({ resolved_at: new Date().toISOString(), resolution, resolved_by: moderatorId })
      .is('resolved_at', null)
      .eq('target_type', targetType)
      .in('target_id', targetIds),
  );
}

async function removeFiles(admin: Admin, bucket: string, paths: string[]): Promise<void> {
  if (paths.length === 0) return;
  must(await admin.storage.from(bucket).remove(paths));
}

/**
 * Signed URLs without the origin ("/storage/v1/object/sign/…"): inside the
 * Edge Runtime the project URL can be an internal host, so the app puts its
 * own project URL in front.
 */
async function signedPaths(admin: Admin, bucket: string, paths: string[]): Promise<Map<string, string>> {
  if (paths.length === 0) return new Map();
  const data = must<{ path: string | null; signedUrl: string | null }[]>(
    await admin.storage.from(bucket).createSignedUrls(paths, SIGNED_URL_SECONDS),
  );
  const local = (url: string) => {
    const parsed = new URL(url);
    return parsed.pathname + parsed.search;
  };
  return new Map(
    data.filter((d) => d.path && d.signedUrl).map((d) => [d.path as string, local(d.signedUrl as string)]),
  );
}

interface PostRow {
  id: string;
  user_id: string;
  created_at: string;
  visibility: string;
  photo_back_path: string;
  photo_front_path: string;
  activity: { sport: string; distance_m: number | null; duration_s: number } | null;
}
interface CommentRow {
  id: string;
  user_id: string;
  post_id: string;
  text: string;
  created_at: string;
}
interface ProfileRow {
  id: string;
  username: string;
  avatar_path: string | null;
  created_at: string;
}

async function queue(admin: Admin) {
  const reports = must<{ target_type: ReportTarget; target_id: string; reason: string; created_at: string }[]>(
    await admin
      .from('reports')
      .select('target_type, target_id, reason, created_at')
      .is('resolved_at', null)
      .order('created_at')
      .limit(REPORT_SCAN),
  );
  const groups = groupReports(
    reports.map((r) => ({
      targetType: r.target_type,
      targetId: r.target_id,
      reason: r.reason,
      createdAt: r.created_at,
    })),
  );
  const idsOf = (type: ReportTarget) => groups.filter((g) => g.targetType === type).map((g) => g.targetId);

  const postIds = idsOf('post');
  const posts: PostRow[] = postIds.length
    ? must(
        await admin
          .from('posts')
          .select(
            'id, user_id, created_at, visibility, photo_back_path, photo_front_path, activity:activities!posts_activity_id_fkey(sport, distance_m, duration_s)',
          )
          .in('id', postIds),
      )
    : [];
  const commentIds = idsOf('comment');
  const comments: CommentRow[] = commentIds.length
    ? must(await admin.from('comments').select('id, user_id, post_id, text, created_at').in('id', commentIds))
    : [];
  const profileIds = [
    ...new Set([...posts.map((p) => p.user_id), ...comments.map((c) => c.user_id), ...idsOf('profile')]),
  ];
  const profiles: ProfileRow[] = profileIds.length
    ? must(await admin.from('profiles').select('id, username, avatar_path, created_at').in('id', profileIds))
    : [];

  const postById = new Map(posts.map((p) => [p.id, p]));
  const commentById = new Map(comments.map((c) => [c.id, c]));
  const profileById = new Map(profiles.map((p) => [p.id, p]));
  const photos = await signedPaths(
    admin,
    'proofs',
    posts.flatMap((p) => [p.photo_back_path, p.photo_front_path]),
  );
  const reportedProfiles = new Set(idsOf('profile'));
  const avatars = await signedPaths(
    admin,
    'avatars',
    profiles.filter((p) => reportedProfiles.has(p.id) && p.avatar_path).map((p) => p.avatar_path as string),
  );
  const authorOf = (id: string | undefined) => {
    const profile = id ? profileById.get(id) : undefined;
    return profile ? { id: profile.id, username: profile.username } : null;
  };

  return groups.map((g) => {
    const post = g.targetType === 'post' ? postById.get(g.targetId) : undefined;
    const comment = g.targetType === 'comment' ? commentById.get(g.targetId) : undefined;
    const profile = g.targetType === 'profile' ? profileById.get(g.targetId) : undefined;
    return {
      targetType: g.targetType,
      targetId: g.targetId,
      reportCount: g.count,
      reasons: g.reasons,
      firstReportedAt: g.firstReportedAt,
      lastReportedAt: g.lastReportedAt,
      author: authorOf(post?.user_id ?? comment?.user_id ?? profile?.id),
      post: post
        ? {
            sport: post.activity?.sport ?? null,
            createdAt: post.created_at,
            visibility: post.visibility,
            distanceM: post.activity?.distance_m ?? null,
            durationS: post.activity?.duration_s ?? null,
            photos: { back: photos.get(post.photo_back_path) ?? '', front: photos.get(post.photo_front_path) ?? '' },
          }
        : null,
      comment: comment ? { text: comment.text, createdAt: comment.created_at, postId: comment.post_id } : null,
      profile: profile
        ? {
            avatarUrl: profile.avatar_path ? (avatars.get(profile.avatar_path) ?? null) : null,
            createdAt: profile.created_at,
          }
        : null,
    };
  });
}

async function removePost(admin: Admin, moderatorId: string, postId: string): Promise<void> {
  const post = must<{ photo_back_path: string; photo_front_path: string } | null>(
    await admin.from('posts').select('photo_back_path, photo_front_path').eq('id', postId).maybeSingle(),
  );
  if (post) {
    const selfies = must<{ photo_path: string }[]>(
      await admin.from('live_reactions').select('photo_path').eq('post_id', postId),
    );
    await removeFiles(admin, 'proofs', [post.photo_back_path, post.photo_front_path]);
    await removeFiles(
      admin,
      'reactions',
      selfies.map((s) => s.photo_path),
    );
  }
  // Reports about its comments go with it (the comments cascade).
  const commentIds = must<{ id: string }[]>(await admin.from('comments').select('id').eq('post_id', postId)).map(
    (c) => c.id,
  );
  await close(admin, moderatorId, 'removed', 'post', [postId]);
  await close(admin, moderatorId, 'removed', 'comment', commentIds);
  if (post) must(await admin.from('posts').delete().eq('id', postId));
}

async function removeComment(admin: Admin, moderatorId: string, commentId: string): Promise<void> {
  await close(admin, moderatorId, 'removed', 'comment', [commentId]);
  must(await admin.from('comments').delete().eq('id', commentId));
}

export default {
  fetch: withSupabase({ auth: 'user' }, async (req, ctx) => {
    if (req.method !== 'POST') return fail(405, 'method_not_allowed');
    const me: string | undefined = ctx.userClaims?.id;
    if (!me) return fail(401, 'not_signed_in');
    const admin: Admin = ctx.supabaseAdmin;
    try {
      const moderator = must(await admin.from('moderators').select('user_id').eq('user_id', me).maybeSingle());
      if (!moderator) return fail(403, 'not_moderator');

      const body = await req.json().catch(() => null);
      const action = body?.action;
      if (action === 'queue') return Response.json({ items: await queue(admin) });

      if (action === 'deleteAccount') {
        const userId = body?.userId;
        if (typeof userId !== 'string' || !UUID.test(userId)) return fail(400, 'bad_request');
        if (userId === me) return fail(403, 'own_account');
        const open = must<number>(await admin.rpc('open_reports_about_user', { p_user_id: userId }));
        if (!open) return fail(404, 'not_reported');
        await deleteUser(admin, userId);
        return Response.json({ ok: true });
      }

      const targetType = body?.targetType;
      const targetId = body?.targetId;
      if (!TARGETS.includes(targetType) || typeof targetId !== 'string' || !UUID.test(targetId)) {
        return fail(400, 'bad_request');
      }
      if ((await openReportCount(admin, targetType, targetId)) === 0) return fail(404, 'not_reported');

      if (action === 'dismiss') {
        await close(admin, me, 'dismissed', targetType, [targetId]);
      } else if (action === 'remove' && targetType === 'post') {
        await removePost(admin, me, targetId);
      } else if (action === 'remove' && targetType === 'comment') {
        await removeComment(admin, me, targetId);
      } else {
        // Profiles are not removed on their own: that is deleteAccount.
        return fail(400, 'bad_request');
      }
      return Response.json({ ok: true });
    } catch (error) {
      console.error('moderation failed:', error);
      return fail(500, 'server_error');
    }
  }),
};
