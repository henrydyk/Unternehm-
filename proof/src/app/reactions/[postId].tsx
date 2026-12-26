import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/Avatar';
import { EmptyState } from '@/components/EmptyState';
import { Pill } from '@/components/Pill';
import { Photo } from '@/components/ProofPhoto';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Sheet, SheetAction } from '@/components/Sheet';
import { Text } from '@/components/Text';
import { dataStore } from '@/data';
import { useSession } from '@/data/session';
import type { LiveReactionItem } from '@/data/types';
import { useFocusData } from '@/hooks/useFocusData';
import { t } from '@/i18n';
import { formatTimeAgo } from '@/lib/format';
import { colors, radius, spacing, type } from '@/theme';

/** All live selfies of a post, big, with who and when. */
export default function LiveReactionsScreen() {
  const router = useRouter();
  const { postId } = useLocalSearchParams<{ postId: string }>();
  const { userId: me } = useSession();
  const { data: item, loading, refresh } = useFocusData(() => dataStore.getPost(String(postId)));
  const [removing, setRemoving] = useState<LiveReactionItem | null>(null);
  const now = new Date();

  if (loading) return <Screen>{null}</Screen>;
  if (!item) {
    return (
      <Screen>
        <ScreenHeader back title={t.live.listTitle} />
        <EmptyState icon="image-outline" title={t.live.notFound} />
      </Screen>
    );
  }

  const mine = item.liveReactions.some((r) => r.user.id === me);
  const react = () => router.push({ pathname: '/react/[postId]', params: { postId: item.post.id } });
  const remove = async () => {
    const target = removing;
    setRemoving(null);
    if (!target) return;
    try {
      await dataStore.removeLiveReaction(item.post.id, target.user.id);
    } finally {
      await refresh();
    }
  };

  return (
    <Screen scroll>
      <ScreenHeader back title={t.live.listTitle} />
      {item.canInteract ? (
        <View style={styles.action}>
          <Pill label={mine ? t.live.again : t.live.react} icon="camera-outline" primary onPress={react} />
        </View>
      ) : null}
      {item.liveReactions.length === 0 ? (
        <EmptyState icon="camera-outline" title={t.live.empty} text={item.canInteract ? t.live.emptyText : undefined} />
      ) : (
        <View style={styles.grid}>
          {item.liveReactions.map((r) => (
            <View key={r.user.id} style={styles.tile} accessible accessibilityLabel={t.live.a11y(r.user.username)}>
              <Photo uri={r.photoUrl} front />
              <View style={styles.caption}>
                <Avatar username={r.user.username} uri={r.user.avatarUrl} size={26} />
                <View style={styles.captionText}>
                  <Text style={[type.caption, styles.name]} numberOfLines={1}>
                    {r.user.username}
                  </Text>
                  <Text style={[type.caption, styles.time]}>{formatTimeAgo(r.createdAt, now)}</Text>
                </View>
              </View>
              {r.canDelete ? (
                <Pressable
                  onPress={() => setRemoving(r)}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel={t.live.remove}
                  style={styles.remove}
                  testID="live-remove"
                >
                  <Ionicons name="trash-outline" size={16} color={colors.text} />
                </Pressable>
              ) : null}
            </View>
          ))}
        </View>
      )}
      <Sheet
        visible={removing !== null}
        onClose={() => setRemoving(null)}
        title={t.live.removeTitle}
        message={removing?.user.id === me ? t.live.removeMine : t.live.removeOther(removing?.user.username ?? '')}
      >
        <SheetAction label={t.live.remove} icon="trash-outline" destructive onPress={() => void remove()} />
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  action: { alignItems: 'center', marginBottom: spacing.lg },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  tile: {
    width: '48.5%',
    aspectRatio: 1,
    borderRadius: radius.lg,
    overflow: 'hidden',
    backgroundColor: colors.surfaceAlt,
  },
  caption: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    padding: spacing.sm,
    backgroundColor: colors.scrim,
  },
  captionText: { flex: 1 },
  name: { color: colors.text, fontWeight: '700' },
  time: { color: colors.textMuted },
  remove: {
    position: 'absolute',
    top: spacing.sm,
    right: spacing.sm,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.scrim,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
