import { RULES } from './rules.ts';

/**
 * Who may post what, and until when. The server enforces the same rules with
 * the insert policy on public.posts (see supabase/migrations).
 */

export type PostRefusal = 'not_verified' | 'post_window_closed' | 'already_posted';

/** Last moment (epoch ms) to post a proof for an activity verified at `verifiedAtMs`. */
export function postDeadline(verifiedAtMs: number): number {
  return verifiedAtMs + RULES.post.maxDelayAfterVerificationS * 1000;
}

export function checkPostAllowed(
  activity: { status: string; verifiedAt: string | null },
  alreadyPosted: boolean,
  nowMs: number,
): PostRefusal | null {
  if (alreadyPosted) return 'already_posted';
  if (activity.status !== 'verified' || !activity.verifiedAt) return 'not_verified';
  if (nowMs > postDeadline(Date.parse(activity.verifiedAt))) return 'post_window_closed';
  return null;
}
