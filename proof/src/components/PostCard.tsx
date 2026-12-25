import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { memo } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import type { FeedItem, FriendRelation, ReactionEmoji } from '@/data/types';
import { t } from '@/i18n';
import { formatTimeAgo } from '@/lib/format';
import { reactionButtons } from '@/lib/reactions';
import { colors, radius, spacing, type } from '@/theme';

import { Avatar } from './Avatar';
import { Pill } from './Pill';
import { ProofBadge } from './ProofBadge';
import { ProofPhoto } from './ProofPhoto';
import { StatCard } from './StatCard';
import { VisibilityTag } from './VisibilityPicker';

interface PostCardProps {
  item: FeedItem;
  now: Date;
  /** Own posts show who sees them; their ⋯ changes that instead of reporting. */
  isOwn: boolean;
  onReact: (item: FeedItem, emoji: ReactionEmoji) => void;
  onOpenComments: (item: FeedItem) => void;
  onOpenAuthor: (item: FeedItem) => void;
  onMore: (item: FeedItem) => void;
  /** Strangers' public posts (no reactions): how we are related, for the request button. */
  relation?: FriendRelation;
  friendActionBusy?: boolean;
  /** Sends a request, or accepts theirs. */
  onFriendAction?: (item: FeedItem) => void;
}

export const PostCard = memo(function PostCard({
  item,
  now,
  isOwn,
  onReact,
  onOpenComments,
  onOpenAuthor,
  onMore,
  relation = 'none',
  friendActionBusy = false,
  onFriendAction,
}: PostCardProps) {
  const { post, author, activity, route, commentCount } = item;
  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Pressable
          style={styles.author}
          onPress={() => onOpenAuthor(item)}
          accessibilityRole="button"
          accessibilityLabel={t.feed.openProfile(author.username)}
        >
          <Avatar username={author.username} size={36} />
          <View style={styles.headerText}>
            <Text style={[type.bodyBold, styles.username]}>{author.username}</Text>
            <View style={styles.meta}>
              <Text style={[type.caption, styles.muted]}>{formatTimeAgo(post.createdAt, now)}</Text>
              {isOwn ? (
                <>
                  <Text style={[type.caption, styles.muted]}>·</Text>
                  <VisibilityTag visibility={post.visibility} />
                </>
              ) : null}
            </View>
          </View>
        </Pressable>
        <Pressable
          onPress={() => onMore(item)}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel={isOwn ? t.visibility.change : t.feed.more}
          testID={isOwn ? 'post-visibility' : 'post-more'}
        >
          <Ionicons name="ellipsis-horizontal" size={22} color={colors.textMuted} />
        </Pressable>
      </View>

      <ProofPhoto back={item.photos.back} front={item.photos.front}>
        <View style={styles.badge}>
          <ProofBadge />
        </View>
      </ProofPhoto>
      <StatCard activity={activity} showBadge={false} route={route} records={item.post.records} />

      {item.canInteract ? (
        <View style={styles.footer}>
          {reactionButtons(item.reactions).map((r) => (
            <Pressable
              key={r.emoji}
              onPress={() => {
                if (Platform.OS !== 'web') void Haptics.selectionAsync();
                onReact(item, r.emoji as ReactionEmoji);
              }}
              accessibilityRole="button"
              accessibilityLabel={t.feed.react(r.emoji)}
              accessibilityState={{ selected: r.mine }}
              style={({ pressed }) => [styles.reaction, r.mine && styles.reactionMine, pressed && styles.pressed]}
            >
              <Text style={[styles.emoji, r.count === 0 && styles.emojiIdle]}>{r.emoji}</Text>
              {r.count > 0 ? (
                <Text style={[type.caption, r.mine ? styles.countMine : styles.count]}>{r.count}</Text>
              ) : null}
            </Pressable>
          ))}
          <Pressable
            onPress={() => onOpenComments(item)}
            accessibilityRole="button"
            accessibilityLabel={t.feed.comments(commentCount)}
            style={({ pressed }) => [styles.reaction, styles.commentButton, pressed && styles.pressed]}
          >
            <Ionicons name="chatbubble-outline" size={17} color={colors.text} />
            {commentCount > 0 ? <Text style={[type.caption, styles.count]}>{commentCount}</Text> : null}
          </Pressable>
        </View>
      ) : (
        <View style={styles.strangerFooter}>
          <Ionicons name="lock-closed-outline" size={14} color={colors.textMuted} />
          <Text style={[type.caption, styles.muted, styles.grow]}>{t.discover.friendsOnly}</Text>
          {onFriendAction ? (
            <Pill
              label={
                relation === 'outgoing'
                  ? t.friends.requested
                  : relation === 'incoming'
                    ? t.friends.accept
                    : t.friends.add
              }
              icon={relation === 'outgoing' ? 'checkmark' : 'person-add-outline'}
              primary={relation !== 'outgoing'}
              disabled={relation === 'outgoing' || friendActionBusy}
              onPress={() => onFriendAction(item)}
              testID="post-friend-action"
            />
          ) : null}
        </View>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  card: { gap: spacing.sm + 2 },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  author: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  headerText: { flex: 1 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  badge: { position: 'absolute', top: spacing.md, right: spacing.md },
  username: { color: colors.text },
  muted: { color: colors.textMuted },
  strangerFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 38,
  },
  grow: { flex: 1 },
  footer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    alignItems: 'center',
  },
  reaction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 38,
    minWidth: 48,
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    borderWidth: 1.5,
    borderColor: colors.surface,
  },
  reactionMine: {
    borderColor: colors.accent,
    backgroundColor: colors.surfaceAlt,
  },
  commentButton: { marginLeft: 'auto' },
  pressed: { opacity: 0.7, transform: [{ scale: 0.96 }] },
  emoji: { fontSize: 17 },
  emojiIdle: { opacity: 0.55 },
  count: { color: colors.text },
  countMine: { color: colors.accent },
});
