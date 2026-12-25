/**
 * delete-account: deletes the caller and everything they made
 * (details in ../_shared/deleteUser.ts).
 */
import { withSupabase } from '@supabase/server';

import { deleteUser, type Admin } from '../_shared/deleteUser.ts';

const fail = (status: number, error: string) => Response.json({ error }, { status });

export default {
  fetch: withSupabase({ auth: 'user' }, async (req, ctx) => {
    if (req.method !== 'POST') return fail(405, 'method_not_allowed');
    const userId: string | undefined = ctx.userClaims?.id;
    if (!userId) return fail(401, 'not_signed_in');
    const admin: Admin = ctx.supabaseAdmin;
    try {
      const photos = await deleteUser(admin, userId);
      return Response.json({ deleted: true, photos });
    } catch (error) {
      console.error('delete-account failed:', error);
      return fail(500, 'server_error');
    }
  }),
};
