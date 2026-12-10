import type { Database } from './types';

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
