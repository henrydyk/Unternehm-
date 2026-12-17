/**
 * delete-account: deletes the caller and everything they made.
 *
 * Order matters: photos first (Storage must be emptied through its API),
 * then reports about the user (they point at rows without a foreign key),
 * then the auth user. Deleting the auth user cascades to the profile and from
 * there to activities, raw and public tracks, posts, reactions, comments,
 * friendships, blocks, own reports and challenge memberships.
 */
import { withSupabase } from '@supabase/server';

// deno-lint-ignore no-explicit-any
type Admin = any;

const BUCKET = 'proofs';
const PAGE = 1000;

const fail = (status: number, error: string) => Response.json({ error }, { status });

/** All object paths under `prefix/`, one level of subfolders deep (<user>/<post>/<file>). */
async function listPhotos(admin: Admin, userId: string): Promise<string[]> {
  const list = async (prefix: string) => {
    const entries: { name: string; id: string | null }[] = [];
    for (let offset = 0; ; offset += PAGE) {
      const { data, error } = await admin.storage.from(BUCKET).list(prefix, { limit: PAGE, offset });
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

export default {
  fetch: withSupabase({ auth: 'user' }, async (req, ctx) => {
    if (req.method !== 'POST') return fail(405, 'method_not_allowed');
    const userId: string | undefined = ctx.userClaims?.id;
    if (!userId) return fail(401, 'not_signed_in');
    const admin: Admin = ctx.supabaseAdmin;
    try {
      const photos = await listPhotos(admin, userId);
      for (let i = 0; i < photos.length; i += PAGE) {
        const { error } = await admin.storage.from(BUCKET).remove(photos.slice(i, i + PAGE));
        if (error) throw error;
      }

      const reports = await admin.rpc('purge_reports_about_user', { p_user_id: userId });
      if (reports.error) throw reports.error;

      const deleted = await admin.auth.admin.deleteUser(userId);
      if (deleted.error) throw deleted.error;

      return Response.json({ deleted: true, photos: photos.length });
    } catch (error) {
      console.error('delete-account failed:', error);
      return fail(500, 'server_error');
    }
  }),
};
