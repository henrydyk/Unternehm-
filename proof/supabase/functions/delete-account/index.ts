/**
 * delete-account: deletes the caller and everything they made.
 *
 * Order matters: photos, profile pictures and live reaction selfies (mine, and
 * friends' on my posts) first (Storage must be emptied through its API),
 * then reports about the user (they point at rows without a foreign key),
 * then the auth user. Deleting the auth user cascades to the profile and from
 * there to activities, raw and public tracks, posts, reactions, comments,
 * friendships, blocks, own reports and challenge memberships.
 */
import { withSupabase } from '@supabase/server';

// deno-lint-ignore no-explicit-any
type Admin = any;

/**
 * Proof photos (<user>/<post>/<side>.jpg), profile pictures (<user>/<uuid>.jpg)
 * and live reaction selfies (<user>/<post>/<uuid>.jpg).
 */
const BUCKETS = ['proofs', 'avatars', 'reactions'];
const PAGE = 1000;

const fail = (status: number, error: string) => Response.json({ error }, { status });

/** All object paths under `<user>/`, one level of subfolders deep (<user>/<post>/<file>). */
async function listPhotos(admin: Admin, bucket: string, userId: string): Promise<string[]> {
  const list = async (prefix: string) => {
    const entries: { name: string; id: string | null }[] = [];
    for (let offset = 0; ; offset += PAGE) {
      const { data, error } = await admin.storage.from(bucket).list(prefix, { limit: PAGE, offset });
      if (error) throw error;
      entries.push(...data);
      if (data.length < PAGE) return entries;
    }
  };
  const paths: string[] = [];
  for (const entry of await list(userId)) {
    if (entry.id) {
      paths.push(`${userId}/${entry.name}`);
      continue;
    }
    // A folder (one per post).
    for (const file of await list(`${userId}/${entry.name}`)) {
      if (file.id) paths.push(`${userId}/${entry.name}/${file.name}`);
    }
  }
  return paths;
}

/** Friends' live reaction selfies on my posts: they would be orphaned by the cascade. */
async function selfiesOnPostsOf(admin: Admin, userId: string): Promise<string[]> {
  const paths: string[] = [];
  for (let offset = 0; ; offset += PAGE) {
    const { data, error } = await admin
      .from('posts')
      .select('id')
      .eq('user_id', userId)
      .order('id')
      .range(offset, offset + PAGE - 1);
    if (error) throw error;
    const ids = (data ?? []).map((p: { id: string }) => p.id);
    for (let i = 0; i < ids.length; i += 100) {
      const selfies = await admin
        .from('live_reactions')
        .select('photo_path')
        .in('post_id', ids.slice(i, i + 100))
        .neq('user_id', userId);
      if (selfies.error) throw selfies.error;
      paths.push(...(selfies.data ?? []).map((r: { photo_path: string }) => r.photo_path));
    }
    if (ids.length < PAGE) return paths;
  }
}

export default {
  fetch: withSupabase({ auth: 'user' }, async (req, ctx) => {
    if (req.method !== 'POST') return fail(405, 'method_not_allowed');
    const userId: string | undefined = ctx.userClaims?.id;
    if (!userId) return fail(401, 'not_signed_in');
    const admin: Admin = ctx.supabaseAdmin;
    try {
      let photos = 0;
      const selfies = await selfiesOnPostsOf(admin, userId);
      for (let i = 0; i < selfies.length; i += PAGE) {
        const { error } = await admin.storage.from('reactions').remove(selfies.slice(i, i + PAGE));
        if (error) throw error;
      }
      photos += selfies.length;
      for (const bucket of BUCKETS) {
        const paths = await listPhotos(admin, bucket, userId);
        for (let i = 0; i < paths.length; i += PAGE) {
          const { error } = await admin.storage.from(bucket).remove(paths.slice(i, i + PAGE));
          if (error) throw error;
        }
        photos += paths.length;
      }

      const reports = await admin.rpc('purge_reports_about_user', { p_user_id: userId });
      if (reports.error) throw reports.error;

      const deleted = await admin.auth.admin.deleteUser(userId);
      if (deleted.error) throw deleted.error;

      return Response.json({ deleted: true, photos });
    } catch (error) {
      console.error('delete-account failed:', error);
      return fail(500, 'server_error');
    }
  }),
};
