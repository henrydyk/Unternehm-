import type { Activity, Database, Post } from './types';

/**
 * Visibility rules of the prototype. They mirror the Row Level Security
 * policies in supabase/migrations exactly, so the app behaves the same once
 * the server enforces them.
 */

export function areFriends(db: Pick<Database, 'friendships'>, a: string, b: string): boolean {
  return db.friendships.some(
    (f) =>
      f.status === 'accepted' &&
      ((f.requesterId === a && f.addresseeId === b) || (f.requesterId === b && f.addresseeId === a)),
  );
}

export function isBlockedEitherWay(db: Pick<Database, 'blocks'>, a: string, b: string): boolean {
  return db.blocks.some(
    (x) => (x.blockerId === a && x.blockedId === b) || (x.blockerId === b && x.blockedId === a),
  );
}

/** Posts, comments, reactions, activities and profiles of `ownerId`. */
export function canSeeContentOf(
  db: Pick<Database, 'friendships' | 'blocks'>,
  viewerId: string,
  ownerId: string,
): boolean {
  if (viewerId === ownerId) return true;
  return areFriends(db, viewerId, ownerId) && !isBlockedEitherWay(db, viewerId, ownerId);
}

export function friendIdsOf(db: Pick<Database, 'friendships'>, userId: string): string[] {
  const ids: string[] = [];
  for (const f of db.friendships) {
    if (f.status !== 'accepted') continue;
    if (f.requesterId === userId) ids.push(f.addresseeId);
    else if (f.addresseeId === userId) ids.push(f.requesterId);
  }
  return ids;
}

/**
 * Like private.can_see_post(): the owner always; others not if a block exists
 * either way; public posts for everyone else, friends' posts for friends.
 */
export function canSeePost(
  db: Pick<Database, 'friendships' | 'blocks'>,
  viewerId: string,
  post: Pick<Post, 'userId' | 'visibility'>,
): boolean {
  if (viewerId === post.userId) return true;
  if (post.visibility === 'private' || isBlockedEitherWay(db, viewerId, post.userId)) return false;
  return post.visibility === 'public' || areFriends(db, viewerId, post.userId);
}

/** Like private.can_interact_with_post(): reactions and comments come from the owner and friends only. */
export function canInteractWithPost(
  db: Pick<Database, 'friendships' | 'blocks'>,
  viewerId: string,
  post: Pick<Post, 'userId' | 'visibility'>,
): boolean {
  return canSeePost(db, viewerId, post) && canSeeContentOf(db, viewerId, post.userId);
}

/** Like private.can_see_activity(): own activities, others' only through a post the viewer may see. */
export function canSeeActivity(
  db: Pick<Database, 'friendships' | 'blocks' | 'posts'>,
  viewerId: string,
  activity: Pick<Activity, 'id' | 'userId'>,
): boolean {
  if (activity.userId === viewerId) return true;
  const post = db.posts.find((p) => p.activityId === activity.id);
  return post !== undefined && canSeePost(db, viewerId, post);
}
