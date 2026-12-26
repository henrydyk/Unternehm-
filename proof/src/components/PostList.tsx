import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';

import { Text } from '@/components/Text';
import { dataStore } from '@/data';
import { useSession } from '@/data/session';
import type { FeedItem, FriendRelation, FriendRequest, Post, ReactionEmoji } from '@/data/types';
import { useFocusData } from '@/hooks/useFocusData';
import { useNow } from '@/hooks/useNow';
import { useProofLock } from '@/hooks/useProofLock';
import { t } from '@/i18n';
import { toggledReactions } from '@/lib/reactions';
import { colors, spacing, type } from '@/theme';

import { ModerationSheet, type ModerationTarget } from './ModerationSheet';
import { OwnPostSheet } from './OwnPostSheet';
import { Pill } from './Pill';
import { PostCard } from './PostCard';
import { Screen } from './Screen';

export interface ListData {
  items: FeedItem[];
  /** Open friend requests, for the button on strangers' posts in discover. */
  requests: FriendRequest[];
}

interface PostListProps {
  load: () => Promise<ListData>;
  /** Above the first post, scrolls with the list. */
  header: ReactElement;
  /** Shown when there is no post (after loading). */
  empty: ReactElement;
  /** Small text under the header when there are posts. */
  hint?: string;
  /** Show "Neue Proofs" when friends post (Supabase Realtime). */
  realtime?: boolean;
}

/**
 * Full post cards with everything that goes with them: reactions, comments,
 * author, ⋯ menu, friend requests on strangers' posts. Feed, discover and the
 * posts of one calendar day.
 */
export function PostList({ load, header, empty, hint, realtime = false }: PostListProps) {
  const router = useRouter();
  const { userId: me } = useSession();
  const { data, refreshing, refresh, loading, update } = useFocusData(load);
  const isLocked = useProofLock();
  const nowMs = useNow(true, 60_000);
  const now = useMemo(() => new Date(nowMs), [nowMs]);
  const [menu, setMenu] = useState<ModerationTarget | null>(null);
  const [ownPost, setOwnPost] = useState<Post | null>(null);
  const [busyUser, setBusyUser] = useState<string | null>(null);
  const list = useRef<FlatList<FeedItem>>(null);
  const [hasNewPosts, setHasNewPosts] = useState(false);

  // Friends' new posts (Supabase Realtime) show a button instead of jumping the list.
  useEffect(() => {
    if (!me || !realtime) return;
    return dataStore.subscribeToFeed(() => setHasNewPosts(true));
  }, [me, realtime]);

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

  const onUnlock = useCallback(() => router.push('/start'), [router]);
  const onLiveReact = useCallback(
    (item: FeedItem) => router.push({ pathname: '/react/[postId]', params: { postId: item.post.id } }),
    [router],
  );
  const onOpenLiveReactions = useCallback(
    (item: FeedItem) => router.push({ pathname: '/reactions/[postId]', params: { postId: item.post.id } }),
    [router],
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
            locked={isLocked(item)}
            onUnlock={onUnlock}
            onLiveReact={onLiveReact}
            onOpenLiveReactions={onOpenLiveReactions}
          />
        )}
        ItemSeparatorComponent={Separator}
        ListHeaderComponent={
          <View style={styles.header}>
            {header}
            {hint && (data?.items.length ?? 0) > 0 ? <Text style={[type.caption, styles.muted]}>{hint}</Text> : null}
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

function Separator() {
  return <View style={styles.separator} />;
}

const styles = StyleSheet.create({
  noPad: { paddingHorizontal: 0 },
  header: { gap: spacing.xs, marginBottom: spacing.lg, paddingHorizontal: spacing.lg },
  muted: { color: colors.textMuted, textAlign: 'center' },
  list: {
    paddingBottom: spacing.xxl,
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
});
