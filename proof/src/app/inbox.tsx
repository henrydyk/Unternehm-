import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/Avatar';
import { EmptyState } from '@/components/EmptyState';
import { Photo } from '@/components/ProofPhoto';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Text } from '@/components/Text';
import { dataStore } from '@/data';
import type { InboxItem } from '@/data/types';
import { useFocusData } from '@/hooks/useFocusData';
import { useNow } from '@/hooks/useNow';
import { t } from '@/i18n';
import { formatTimeAgo } from '@/lib/format';
import { loadInboxSeen, saveInboxSeen } from '@/services/inboxSeen';
import { colors, radius, spacing, type } from '@/theme';
import { berlinDate } from '@/verification/time';

async function loadInbox() {
  const me = dataStore.getSessionUserId();
  const [items, seenAt] = await Promise.all([dataStore.getInbox(), me ? loadInboxSeen(me) : null]);
  return { me, items, seenAt };
}

/**
 * "Neuigkeiten": what friends did on my proofs and who wants to be friends.
 * Opening it counts as seen; what came since the last visit is marked "Neu".
 */
export default function InboxScreen() {
  const router = useRouter();
  const { data, loading } = useFocusData(loadInbox);
  const nowMs = useNow(true, 60_000);
  const now = useMemo(() => new Date(nowMs), [nowMs]);
  // Keep the marks of this visit while the screen is open, even after saving.
  const [shownSeenAt, setShownSeenAt] = useState<string | null | undefined>(undefined);

  useFocusEffect(
    useCallback(() => {
      const me = dataStore.getSessionUserId();
      if (!me) return;
      void loadInboxSeen(me).then((seen) => {
        setShownSeenAt(seen);
        return saveInboxSeen(me, new Date());
      });
    }, []),
  );

  const open = (item: InboxItem) => {
    if (item.kind === 'friendRequest') router.navigate('/friends');
    else if (item.kind === 'friendAccepted') router.push({ pathname: '/user/[id]', params: { id: item.actor.id } });
    else if (item.kind === 'comment' && item.postId)
      router.push({ pathname: '/comments/[postId]', params: { postId: item.postId } });
    else if (item.kind === 'liveReaction' && item.postId)
      router.push({ pathname: '/reactions/[postId]', params: { postId: item.postId } });
    else if (item.postCreatedAt && data?.me)
      router.push({
        pathname: '/day/[userId]/[date]',
        params: { userId: data.me, date: berlinDate(new Date(item.postCreatedAt)) },
      });
  };

  const items = data?.items ?? [];
  const seenAt = shownSeenAt === undefined ? (data?.seenAt ?? null) : shownSeenAt;

  return (
    <Screen scroll>
      <ScreenHeader back title={t.inbox.title} />
      {!loading && items.length === 0 ? (
        <EmptyState icon="notifications-outline" title={t.inbox.emptyTitle} text={t.inbox.emptyText} />
      ) : (
        <View style={styles.list}>
          {items.map((item) => (
            <Row
              key={item.id}
              item={item}
              now={now}
              unread={seenAt === null || Date.parse(item.createdAt) > Date.parse(seenAt)}
              onPress={() => open(item)}
            />
          ))}
        </View>
      )}
    </Screen>
  );
}

function Row({ item, now, unread, onPress }: { item: InboxItem; now: Date; unread: boolean; onPress: () => void }) {
  const meta = [item.sport ? t.sports[item.sport] : null, formatTimeAgo(item.createdAt, now)].filter(Boolean);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      testID={`inbox-${item.kind}`}
    >
      <View>
        <Avatar username={item.actor.username} uri={item.actor.avatarUrl} size={44} />
        {unread ? <View style={styles.dot} accessibilityLabel={t.inbox.unread} /> : null}
      </View>
      <View style={styles.body}>
        <Text style={[type.body, styles.text]} numberOfLines={2}>
          <Text style={type.bodyBold}>{item.actor.username}</Text> {t.inbox[item.kind]}
        </Text>
        {item.text ? (
          <Text style={[type.body, styles.quote]} numberOfLines={2}>
            {item.text}
          </Text>
        ) : null}
        <Text style={[type.caption, styles.muted]}>{meta.join(' · ')}</Text>
      </View>
      {item.emoji ? <Text style={styles.emoji}>{item.emoji}</Text> : null}
      {item.selfieUrl ? (
        <View style={styles.selfie}>
          <Photo uri={item.selfieUrl} front />
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  list: { marginTop: spacing.md, paddingBottom: spacing.xl },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.surfaceAlt,
  },
  pressed: { opacity: 0.7 },
  dot: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: colors.danger,
    borderWidth: 2,
    borderColor: colors.bg,
  },
  body: { flex: 1, gap: 2 },
  text: { color: colors.text },
  quote: { color: colors.textMuted },
  muted: { color: colors.textDim },
  emoji: { fontSize: 28 },
  selfie: { width: 48, height: 48, borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.surface },
});
