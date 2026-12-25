import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';

import { EmptyState } from '@/components/EmptyState';
import { FriendsButton } from '@/components/FriendsButton';
import { ModerationSheet, type ModerationTarget } from '@/components/ModerationSheet';
import { Pill } from '@/components/Pill';
import { PostCard } from '@/components/PostCard';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { StreakChip } from '@/components/StreakChip';
import { VisibilitySheet } from '@/components/VisibilitySheet';
import { dataStore } from '@/data';
import { useSession } from '@/data/session';
import type { FeedItem, Post, ReactionEmoji } from '@/data/types';
import { useFocusData } from '@/hooks/useFocusData';
import { useNow } from '@/hooks/useNow';
import { t } from '@/i18n';
import { toggledReactions } from '@/lib/reactions';
import { colors, spacing } from '@/theme';

/** Feed: only me and confirmed friends, newest first. */
export default function FeedScreen() {
  const router = useRouter();
  const { userId: me } = useSession();
  const { data, refreshing, refresh, loading, update } = useFocusData(() => dataStore.getFeed());
  const nowMs = useNow(true, 60_000);
  const now = useMemo(() => new Date(nowMs), [nowMs]);
  const [menu, setMenu] = useState<ModerationTarget | null>(null);
  const [ownPost, setOwnPost] = useState<Post | null>(null);
  const list = useRef<FlatList<FeedItem>>(null);
  const [hasNewPosts, setHasNewPosts] = useState(false);

  // Friends' new posts (Supabase Realtime) show a button instead of jumping the list.
  useEffect(() => {
    if (!me) return;
    return dataStore.subscribeToFeed(() => setHasNewPosts(true));
  }, [me]);

  const showNewPosts = useCallback(async () => {
    setHasNewPosts(false);
    list.current?.scrollToOffset({ offset: 0, animated: true });
    await refresh();
  }, [refresh]);

  const setReactions = useCallback(
    (postId: string, reactions: FeedItem['reactions']) =>
      update((items) => items?.map((i) => (i.post.id === postId ? { ...i, reactions } : i))),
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
    (item: FeedItem) => router.push({ pathname: '/comments/[postId]', params: { postId: item.post.id } }),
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
      // Own post: who sees it. Others': report or block.
      if (item.author.id === me) setOwnPost(item.post);
      else setMenu({ type: 'post', id: item.post.id, user: item.author });
    },
    [me],
  );

  return (
    <Screen bottomInset={false} contentStyle={styles.noPad}>
      <FlatList
        ref={list}
        data={data ?? []}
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
          />
        )}
        ItemSeparatorComponent={Separator}
        ListHeaderComponent={
          <ScreenHeader
            title={t.feed.title}
            right={
              <View style={styles.headerRight}>
                <StreakChip />
                <FriendsButton />
              </View>
            }
          />
        }
        ListEmptyComponent={
          loading ? undefined : (
            <EmptyState
              icon="people-outline"
              title={t.feed.emptyTitle}
              text={t.feed.emptyText}
              action={{ label: t.feed.findFriends, onPress: () => router.push('/friends') }}
            />
          )
        }
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={showNewPosts} tintColor={colors.accent} />
        }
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
      <VisibilitySheet
        key={ownPost?.id ?? 'closed'}
        post={ownPost}
        onClose={() => setOwnPost(null)} onChanged={() => void refresh()} />
    </Screen>
  );
}

function Separator() {
  return <View style={styles.separator} />;
}

const styles = StyleSheet.create({
  noPad: { paddingHorizontal: 0 },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  list: { paddingHorizontal: spacing.xl, paddingBottom: spacing.xxl, flexGrow: 1 },
  separator: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginVertical: spacing.xl },
  newPosts: { position: 'absolute', top: spacing.md, left: 0, right: 0, alignItems: 'center' },
});
