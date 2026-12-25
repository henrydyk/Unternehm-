import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { CAPTURE_AREA_HEIGHT, CaptureButton } from '@/components/CaptureButton';
import { EmptyState } from '@/components/EmptyState';
import { FriendsButton } from '@/components/FriendsButton';
import { ModerationSheet, type ModerationTarget } from '@/components/ModerationSheet';
import { OwnPostSheet } from '@/components/OwnPostSheet';
import { Pill } from '@/components/Pill';
import { PostCard } from '@/components/PostCard';
import { ProfileButton } from '@/components/ProfileButton';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { StreakChip } from '@/components/StreakChip';
import { dataStore } from '@/data';
import { useSession } from '@/data/session';
import type { FeedItem, FriendRelation, FriendRequest, Post, ReactionEmoji } from '@/data/types';
import { useFocusData } from '@/hooks/useFocusData';
import { useNow } from '@/hooks/useNow';
import { t } from '@/i18n';
import { toggledReactions } from '@/lib/reactions';
import { colors, spacing, type } from '@/theme';

type Mode = 'friends' | 'discover';

/**
 * Home. Feed: me and confirmed friends. Discover: everyone's public proofs.
 * Newest first. The shutter at the bottom starts a proof.
 */
export default function FeedScreen() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>('friends');
  const { data: me } = useFocusData(() => dataStore.getMyProfile());
  const header = (
    <>
      <ScreenHeader
        left={
          <View style={styles.headerSide}>
            <FriendsButton />
            <Pressable
              onPress={() => router.push('/challenges')}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel={t.tabs.challenges}
              testID="open-challenges"
            >
              <Ionicons name="trophy-outline" size={24} color={colors.text} />
            </Pressable>
          </View>
        }
        center={
          <Text style={styles.wordmark} accessibilityRole="header">
            {t.app.name}
          </Text>
        }
        right={
          me ? (
            <View style={styles.headerSide}>
              <StreakChip profile={me} />
              <ProfileButton username={me.username} />
            </View>
          ) : null
        }
      />
      <ModeSwitch mode={mode} onChange={setMode} />
    </>
  );
  // A separate list per mode, so each keeps its own data and scroll position logic simple.
  return (
    <View style={styles.root}>
      {mode === 'friends' ? (
        <PostList key="friends" mode="friends" header={header} />
      ) : (
        <PostList key="discover" mode="discover" header={header} />
      )}
      <CaptureButton profile={me ?? null} />
    </View>
  );
}

interface ListData {
  items: FeedItem[];
  /** Open friend requests, for the button on strangers' posts in discover. */
  requests: FriendRequest[];
}

async function loadList(mode: Mode): Promise<ListData> {
  if (mode === 'friends') return { items: await dataStore.getFeed(), requests: [] };
  const [items, requests] = await Promise.all([dataStore.getDiscover(), dataStore.listFriendRequests()]);
  return { items, requests };
}

function PostList({ mode, header }: { mode: Mode; header: ReactElement }) {
  const router = useRouter();
  const { userId: me } = useSession();
  const { data, refreshing, refresh, loading, update } = useFocusData(() => loadList(mode));
  const nowMs = useNow(true, 60_000);
  const now = useMemo(() => new Date(nowMs), [nowMs]);
  const [menu, setMenu] = useState<ModerationTarget | null>(null);
  const [ownPost, setOwnPost] = useState<Post | null>(null);
  const [busyUser, setBusyUser] = useState<string | null>(null);
  const list = useRef<FlatList<FeedItem>>(null);
  const [hasNewPosts, setHasNewPosts] = useState(false);

  // Friends' new posts (Supabase Realtime) show a button instead of jumping the list.
  useEffect(() => {
    if (!me || mode !== 'friends') return;
    return dataStore.subscribeToFeed(() => setHasNewPosts(true));
  }, [me, mode]);

  const showNewPosts = useCallback(async () => {
    setHasNewPosts(false);
    list.current?.scrollToOffset({ offset: 0, animated: true });
    await refresh();
  }, [refresh]);

  const setReactions = useCallback(
    (postId: string, reactions: FeedItem['reactions']) =>
      update(
        (d) =>
          d && {
            ...d,
            items: d.items.map((i) => (i.post.id === postId ? { ...i, reactions } : i)),
          },
      ),
    [update],
  );

  const onReact = useCallback(
    async (item: FeedItem, emoji: ReactionEmoji) => {
      // Show the tap at once; the DataStore answer replaces it.
      setReactions(item.post.id, toggledReactions(item.reactions, emoji));
      try {
        setReactions(item.post.id, await dataStore.toggleReaction(item.post.id, emoji));
      } catch {
        await refresh();
      }
    },
    [setReactions, refresh],
  );

  const onOpenComments = useCallback(
    (item: FeedItem) =>
      router.push({
        pathname: '/comments/[postId]',
        params: { postId: item.post.id },
      }),
    [router],
  );

  const onOpenAuthor = useCallback(
    (item: FeedItem) => {
      if (item.author.id === me) router.navigate('/profile');
      else router.push({ pathname: '/user/[id]', params: { id: item.author.id } });
    },
    [router, me],
  );

  const onMore = useCallback(
    (item: FeedItem) => {
      // Own post: share it, who sees it. Others': report or block.
      if (item.author.id === me) setOwnPost(item.post);
      else setMenu({ type: 'post', id: item.post.id, user: item.author });
    },
    [me],
  );

  const relationOf = useCallback(
    (userId: string): FriendRelation => data?.requests.find((r) => r.userId === userId)?.direction ?? 'none',
    [data?.requests],
  );

  const onFriendAction = useCallback(
    async (item: FeedItem) => {
      const userId = item.author.id;
      setBusyUser(userId);
      try {
        if (relationOf(userId) === 'incoming') await dataStore.acceptFriendRequest(userId);
        else await dataStore.sendFriendRequest(userId);
      } catch {
        // The list reloads either way and shows the real state.
      }
      await refresh();
      setBusyUser(null);
    },
    [relationOf, refresh],
  );

  const empty =
    mode === 'friends' ? (
      <EmptyState
        icon="people-outline"
        title={t.feed.emptyTitle}
        text={t.feed.emptyText}
        action={{
          label: t.feed.findFriends,
          onPress: () => router.push('/friends'),
        }}
      />
    ) : (
      <EmptyState icon="compass-outline" title={t.discover.emptyTitle} text={t.discover.emptyText} />
    );

  return (
    <Screen bottomInset={false} contentStyle={styles.noPad}>
      <FlatList
        ref={list}
        data={data?.items ?? []}
        keyExtractor={(item) => item.post.id}
        renderItem={({ item }) => (
          <PostCard
            item={item}
            now={now}
            isOwn={item.author.id === me}
            onReact={onReact}
            onOpenComments={onOpenComments}
            onOpenAuthor={onOpenAuthor}
            onMore={onMore}
            relation={item.canInteract ? undefined : relationOf(item.author.id)}
            friendActionBusy={busyUser === item.author.id}
            onFriendAction={onFriendAction}
          />
        )}
        ItemSeparatorComponent={Separator}
        ListHeaderComponent={
          <View style={styles.header}>
            {header}
            {mode === 'discover' && (data?.items.length ?? 0) > 0 ? (
              <Text style={[type.caption, styles.muted]}>{t.discover.hint}</Text>
            ) : null}
          </View>
        }
        ListEmptyComponent={loading ? undefined : empty}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={showNewPosts} tintColor={colors.text} />}
      />
      {hasNewPosts ? (
        <View style={styles.newPosts} pointerEvents="box-none">
          <Pill label={t.feed.newPosts} icon="arrow-up" primary onPress={showNewPosts} />
        </View>
      ) : null}
      <ModerationSheet
        key={menu?.id ?? 'closed'}
        target={menu}
        onClose={() => setMenu(null)}
        onBlocked={() => void refresh()}
      />
      <OwnPostSheet
        key={ownPost?.id ?? 'closed'}
        post={ownPost}
        onClose={() => setOwnPost(null)}
        onChanged={() => void refresh()}
      />
    </Screen>
  );
}

const MODES: Mode[] = ['friends', 'discover'];

/** Two words under the wordmark: the selected one white, the other grey. */
function ModeSwitch({ mode, onChange }: { mode: Mode; onChange: (mode: Mode) => void }) {
  return (
    <View style={styles.switch} accessibilityRole="tablist">
      {MODES.map((m) => {
        const selected = m === mode;
        return (
          <Pressable
            key={m}
            onPress={() => onChange(m)}
            hitSlop={8}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            testID={`feed-mode-${m}`}
            style={({ pressed }) => pressed && !selected && styles.pressed}
          >
            <Text style={[styles.mode, selected && styles.modeSelected]}>{t.feed.modes[m]}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function Separator() {
  return <View style={styles.separator} />;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  noPad: { paddingHorizontal: 0 },
  header: { gap: spacing.xs, marginBottom: spacing.lg, paddingHorizontal: spacing.lg },
  headerSide: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  wordmark: { color: colors.text, fontSize: 26, lineHeight: 30, fontWeight: '900', letterSpacing: -1 },
  muted: { color: colors.textMuted, textAlign: 'center' },
  list: {
    paddingBottom: CAPTURE_AREA_HEIGHT + spacing.xl,
    flexGrow: 1,
  },
  separator: { height: spacing.xxl },
  newPosts: {
    position: 'absolute',
    top: spacing.md,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  switch: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.xl,
    paddingVertical: spacing.xs,
  },
  mode: { fontSize: 16, lineHeight: 22, fontWeight: '700', color: colors.textDim },
  modeSelected: { color: colors.text },
  pressed: { opacity: 0.6 },
});
