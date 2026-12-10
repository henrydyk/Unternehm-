import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, Text, View } from 'react-native';

import type { FeedItem } from '@/data/types';
import { formatTimeAgo } from '@/lib/format';
import { colors, radius, spacing, type } from '@/theme';

import { Avatar } from './Avatar';
import { ProofPhoto } from './ProofPhoto';
import { RouteMap } from './RouteMap';
import { StatCard } from './StatCard';

/** Read-only for now. Reactions, comments and the ⋯ menu follow in step 3. */
export function PostCard({ item, now }: { item: FeedItem; now: Date }) {
  const { post, author, activity, route, reactions, commentCount } = item;
  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Avatar username={author.username} size={36} />
        <View style={styles.headerText}>
          <Text style={[type.bodyBold, styles.username]}>{author.username}</Text>
          <Text style={[type.caption, styles.muted]}>{formatTimeAgo(post.createdAt, now)}</Text>
        </View>
      </View>

      <ProofPhoto back={item.photos.back} front={item.photos.front} />
      <StatCard activity={activity} />
      {route ? <RouteMap route={route} sport={activity.sport} /> : null}

      {reactions.length > 0 || commentCount > 0 ? (
        <View style={styles.footer}>
          {reactions.map((r) => (
            <View key={r.emoji} style={[styles.reaction, r.mine && styles.reactionMine]}>
              <Text style={styles.emoji}>{r.emoji}</Text>
              <Text style={[type.caption, styles.count]}>{r.count}</Text>
            </View>
          ))}
          {commentCount > 0 ? (
            <View style={styles.comments}>
              <Ionicons name="chatbubble" size={14} color={colors.textMuted} />
              <Text style={[type.caption, styles.muted]}>{commentCount}</Text>
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  headerText: { flex: 1 },
  username: { color: colors.text },
  muted: { color: colors.textMuted },
  footer: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, alignItems: 'center' },
  reaction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: colors.surface,
  },
  reactionMine: { borderColor: colors.accent },
  emoji: { fontSize: 15 },
  count: { color: colors.text },
  comments: { flexDirection: 'row', alignItems: 'center', gap: 4, marginLeft: spacing.xs },
});
