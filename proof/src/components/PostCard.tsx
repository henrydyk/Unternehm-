import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { memo } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/Text';
import type { FeedItem, FriendRelation, ReactionEmoji } from '@/data/types';
import { t } from '@/i18n';
import { formatTimeAgo } from '@/lib/format';
import { reactionButtons } from '@/lib/reactions';
import { colors, radius, spacing, type } from '@/theme';

import { Avatar } from './Avatar';
import { LiveReactionStrip } from './LiveReactions';
import { PhotoStats } from './PhotoStats';
import { Pill } from './Pill';
import { ProofBadge } from './ProofBadge';
import { ProofPhoto } from './ProofPhoto';
import { VisibilityTag } from './VisibilityPicker';

interface PostCardProps {
  item: FeedItem;
  now: Date;
  /** Own posts show who sees them; their ⋯ changes that instead of reporting. */
  isOwn: boolean;
  onReact: (item: FeedItem, emoji: ReactionEmoji) => void;
  onOpenComments: (item: FeedItem) => void;
  /** Opens the front camera for a live selfie reaction. */
  onLiveReact?: (item: FeedItem) => void;
  /** Shows all live reactions of the post. */
  onOpenLiveReactions?: (item: FeedItem) => void;
  onOpenAuthor: (item: FeedItem) => void;
  onMore: (item: FeedItem) => void;
  /** Strangers' public posts (no reactions): how we are related, for the request button. */
  relation?: FriendRelation;
  friendActionBusy?: boolean;
  /** Sends a request, or accepts theirs. */
  onFriendAction?: (item: FeedItem) => void;
  /** "Erst Proof, dann Feed": today's proof of someone else while mine is missing. */
  locked?: boolean;
  /** The button on a locked card. */
  onUnlock?: () => void;
}

export const PostCard = memo(function PostCard({
  item,
  now,
  isOwn,
  onReact,
  onOpenComments,
  onLiveReact,
  onOpenLiveReactions,
  onOpenAuthor,
  onMore,
  relation = 'none',
  friendActionBusy = false,
  onFriendAction,
  locked = false,
  onUnlock,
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
          <Avatar username={author.username} uri={author.avatarUrl} size={34} />
          <View style={styles.headerText}>
            <Text style={[type.bodyBold, styles.username]} numberOfLines={1}>
              {author.username}
            </Text>
            <View style={styles.meta}>
              <Text style={[type.caption, styles.muted]} numberOfLines={1}>
                {t.sports[activity.sport]} · {formatTimeAgo(post.createdAt, now)}
              </Text>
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
          <Ionicons name="ellipsis-horizontal" size={22} color={colors.text} />
        </Pressable>
      </View>

      <View style={styles.photo}>
        <ProofPhoto back={item.photos.back} front={item.photos.front} swappable locked={locked}>
          <View style={styles.badge} pointerEvents="none">
            <ProofBadge onPhoto compact />
          </View>
          {locked ? (
            <View style={styles.lock} accessible accessibilityLabel={t.lock.a11y(author.username)} testID="post-locked">
              <View style={styles.lockIcon}>
                <Ionicons name="lock-closed" size={26} color={colors.text} />
              </View>
              <Text style={[type.heading, styles.lockTitle]}>{t.lock.title}</Text>
              <Text style={[type.body, styles.lockText]}>{t.lock.text(author.username)}</Text>
              {onUnlock ? (
                <Pill label={t.lock.action} icon="flash" primary onPress={onUnlock} testID="post-unlock" />
              ) : null}
            </View>
          ) : (
            <PhotoStats activity={activity} route={route} records={post.records} />
          )}
        </ProofPhoto>
      </View>

      {locked ? null : item.canInteract ? (
        <View style={styles.below}>
          <View style={styles.reactions}>
            {reactionButtons(item.reactions).map((r) => (
              <Pressable
                key={r.emoji}
                onPress={() => {
                  if (Platform.OS !== 'web') void Haptics.selectionAsync();
                  onReact(item, r.emoji as ReactionEmoji);
                }}
                hitSlop={4}
                accessibilityRole="button"
                accessibilityLabel={t.feed.react(r.emoji)}
                accessibilityState={{ selected: r.mine }}
                style={({ pressed }) => [styles.reaction, r.mine && styles.reactionMine, pressed && styles.pressed]}
              >
                <Text style={[styles.emoji, r.count === 0 && styles.emojiIdle]}>{r.emoji}</Text>
                {r.count > 0 ? <Text style={[type.caption, styles.count]}>{r.count}</Text> : null}
              </Pressable>
            ))}
            {onLiveReact ? (
              <Pressable
                onPress={() => onLiveReact(item)}
                hitSlop={4}
                accessibilityRole="button"
                accessibilityLabel={t.live.button}
                testID="post-live-react"
                style={({ pressed }) => [styles.reaction, styles.liveButton, pressed && styles.pressed]}
              >
                <Ionicons name="camera-outline" size={21} color={colors.text} />
              </Pressable>
            ) : null}
          </View>
          {onOpenLiveReactions ? (
            <LiveReactionStrip items={item.liveReactions} onPress={() => onOpenLiveReactions(item)} />
          ) : null}
          <Pressable
            onPress={() => onOpenComments(item)}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel={t.feed.comments(commentCount)}
            testID="post-comments"
            style={({ pressed }) => pressed && styles.pressed}
          >
            <Text style={[type.body, styles.muted]}>
              {commentCount > 0 ? t.feed.viewComments(commentCount) : t.feed.addComment}
            </Text>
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
  card: { gap: spacing.md },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg },
  author: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 2,
  },
  headerText: { flex: 1 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  photo: { paddingHorizontal: spacing.sm },
  badge: { position: 'absolute', top: spacing.md, right: spacing.md },
  lock: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    padding: spacing.xxl,
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  lockIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.scrim,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  lockTitle: { color: colors.text, textAlign: 'center' },
  lockText: { color: colors.text, textAlign: 'center', opacity: 0.85, marginBottom: spacing.sm },
  username: { color: colors.text },
  muted: { color: colors.textMuted },
  below: { paddingHorizontal: spacing.lg, gap: spacing.sm },
  strangerFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 38,
    paddingHorizontal: spacing.lg,
  },
  grow: { flex: 1 },
  reactions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, alignItems: 'center' },
  reaction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 36,
    minWidth: 44,
    justifyContent: 'center',
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm + 2,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  reactionMine: { backgroundColor: colors.surfaceAlt, borderColor: colors.border },
  liveButton: { marginLeft: 'auto' },
  pressed: { opacity: 0.6, transform: [{ scale: 0.96 }] },
  emoji: { fontSize: 20 },
  emojiIdle: { opacity: 0.45 },
  count: { color: colors.text, fontWeight: '700' },
});
