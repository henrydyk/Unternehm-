import type { FriendRequest, InboxItem } from './types';

export const INBOX_LIMIT = 50;
export const INBOX_DAYS = 30;
const DAY_MS = 86_400_000;

/**
 * Same for both backends: adds open requests to me (by name only), drops
 * what is older than `INBOX_DAYS`, newest first, at most `INBOX_LIMIT`.
 */
export function finishInbox(events: InboxItem[], requests: FriendRequest[], now: Date): InboxItem[] {
  const asks: InboxItem[] = requests
    .filter((r) => r.direction === 'incoming')
    .map((r) => ({
      id: `friendRequest:${r.userId}`,
      kind: 'friendRequest',
      actor: { id: r.userId, username: r.username, avatarUrl: null },
      createdAt: r.createdAt,
      postId: null,
      postCreatedAt: null,
      sport: null,
      emoji: null,
      text: null,
      selfieUrl: null,
    }));
  const from = now.getTime() - INBOX_DAYS * DAY_MS;
  return (
    [...events, ...asks]
      .filter((item) => Date.parse(item.createdAt) >= from)
      // Numbers, not strings: the server writes "+00:00" and microseconds, the app "Z".
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt) || a.id.localeCompare(b.id))
      .slice(0, INBOX_LIMIT)
  );
}

/** How many came after I last looked (null: never looked, all count). */
export function unreadCount(items: InboxItem[], seenAt: string | null): number {
  if (seenAt === null) return items.length;
  const seen = Date.parse(seenAt);
  return items.filter((item) => Date.parse(item.createdAt) > seen).length;
}
