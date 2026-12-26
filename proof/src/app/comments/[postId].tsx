import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar } from '@/components/Avatar';
import { EmptyState } from '@/components/EmptyState';
import { ModerationSheet, type ExtraAction } from '@/components/ModerationSheet';
import { ScreenHeader } from '@/components/ScreenHeader';
import { SportIcon } from '@/components/SportIcon';
import { FONT_SCALE, Text } from '@/components/Text';
import { dataStore } from '@/data';
import { DataStoreError } from '@/data/DataStore';
import { useSession } from '@/data/session';
import type { CommentItem, FeedItem } from '@/data/types';
import { useFocusData } from '@/hooks/useFocusData';
import { useNow } from '@/hooks/useNow';
import { t } from '@/i18n';
import { errorText } from '@/lib/errors';
import { COMMENT_MAX, commentLength, normalizeComment } from '@/lib/comment';
import { formatTimeAgo } from '@/lib/format';
import { colors, inputReset, radius, spacing, type } from '@/theme';

async function loadComments(postId: string): Promise<{ post: FeedItem | null; comments: CommentItem[] }> {
  const post = await dataStore.getPost(postId);
  if (!post) return { post: null, comments: [] };
  return { post, comments: await dataStore.getComments(postId) };
}

/** Comments of one post: read, write, delete; ⋯ → Melden / Blockieren. */
export default function CommentsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { postId } = useLocalSearchParams<{ postId: string }>();
  const { userId: me } = useSession();
  const { data, loading, refresh, update } = useFocusData(() => loadComments(postId));
  const nowMs = useNow(true, 60_000);
  const now = useMemo(() => new Date(nowMs), [nowMs]);
  const listRef = useRef<FlatList<CommentItem>>(null);

  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [menu, setMenu] = useState<CommentItem | null>(null);

  const canSend = normalizeComment(text) !== null && !sending;
  const length = commentLength(text);

  const send = async () => {
    if (!canSend) return;
    setSending(true);
    setError(null);
    try {
      const item = await dataStore.addComment(postId, text);
      update((d) => d && { ...d, comments: [...d.comments, item] });
      setText('');
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 50);
    } catch (e) {
      setError(
        e instanceof DataStoreError && e.code === 'commentInvalid'
          ? t.comments.invalid
          : errorText(e, t.comments.sendFailed),
      );
    } finally {
      setSending(false);
    }
  };

  const openAuthor = (userId: string) => {
    if (userId === me) router.navigate('/profile');
    else router.push({ pathname: '/user/[id]', params: { id: userId } });
  };

  const extraActions: ExtraAction[] =
    menu?.canDelete === true
      ? [
          {
            label: t.comments.delete,
            icon: 'trash-outline',
            destructive: true,
            onPress: async () => {
              await dataStore.deleteComment(menu.comment.id);
              update((d) => d && { ...d, comments: d.comments.filter((c) => c.comment.id !== menu.comment.id) });
            },
          },
        ]
      : [];

  const post = data?.post ?? null;

  return (
    <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={-insets.bottom} style={styles.root}>
      <View style={[styles.header, { paddingTop: insets.top }]}>
        <ScreenHeader back title={t.comments.title} />
        {post ? (
          <View style={styles.context}>
            <SportIcon sport={post.activity.sport} size={16} />
            <Text style={[type.caption, styles.muted]} numberOfLines={1}>
              {post.author.username} · {t.sports[post.activity.sport]} · {formatTimeAgo(post.post.createdAt, now)}
            </Text>
          </View>
        ) : null}
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.text} />
        </View>
      ) : !post ? (
        <EmptyState icon="eye-off-outline" title={t.comments.gone} />
      ) : (
        <FlatList
          ref={listRef}
          data={data?.comments ?? []}
          keyExtractor={(item) => item.comment.id}
          renderItem={({ item }) => (
            <CommentRow item={item} now={now} onOpenAuthor={openAuthor} onMore={() => setMenu(item)} />
          )}
          ListEmptyComponent={
            <EmptyState icon="chatbubbles-outline" title={t.comments.emptyTitle} text={t.comments.emptyText} />
          }
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
        />
      )}

      {post ? (
        <View style={[styles.inputBar, { paddingBottom: Math.max(insets.bottom, spacing.md) }]}>
          {error ? <Text style={[type.caption, styles.error]}>{error}</Text> : null}
          <View style={styles.inputRow}>
            <TextInput
              maxFontSizeMultiplier={FONT_SCALE.tight}
              value={text}
              onChangeText={setText}
              placeholder={t.comments.placeholder}
              placeholderTextColor={colors.textDim}
              style={[type.body, styles.input, inputReset]}
              multiline
              maxLength={COMMENT_MAX}
              keyboardAppearance="dark"
              selectionColor={colors.primary}
              cursorColor={colors.primary}
              accessibilityLabel={t.comments.placeholder}
              testID="comment-input"
            />
            <Pressable
              onPress={send}
              disabled={!canSend}
              accessibilityRole="button"
              accessibilityLabel={t.comments.send}
              accessibilityState={{ disabled: !canSend, busy: sending }}
              style={[styles.send, !canSend && styles.sendDisabled]}
              testID="comment-send"
            >
              {sending ? (
                <ActivityIndicator color={colors.onPrimary} />
              ) : (
                <Ionicons name="arrow-up" size={22} color={colors.onPrimary} />
              )}
            </Pressable>
          </View>
          {length > COMMENT_MAX - 50 ? (
            <Text style={[type.caption, styles.counter]}>
              {length}/{COMMENT_MAX}
            </Text>
          ) : null}
        </View>
      ) : null}

      <ModerationSheet
        key={menu?.comment.id ?? 'closed'}
        target={menu ? { type: 'comment', id: menu.comment.id, user: menu.author } : null}
        extraActions={extraActions}
        onClose={() => setMenu(null)}
        onBlocked={(userId) => {
          // Blocking the post's author hides the whole post.
          if (userId === post?.author.id) router.back();
          else void refresh();
        }}
      />
    </KeyboardAvoidingView>
  );
}

interface CommentRowProps {
  item: CommentItem;
  now: Date;
  onOpenAuthor: (userId: string) => void;
  onMore: () => void;
}

function CommentRow({ item, now, onOpenAuthor, onMore }: CommentRowProps) {
  const { comment, author } = item;
  return (
    <View style={styles.row}>
      <Pressable
        onPress={() => onOpenAuthor(author.id)}
        accessibilityRole="button"
        accessibilityLabel={t.feed.openProfile(author.username)}
      >
        <Avatar username={author.username} uri={author.avatarUrl} size={34} />
      </Pressable>
      <View style={styles.body}>
        <Text style={[type.caption, styles.meta]}>
          <Text style={styles.name} onPress={() => onOpenAuthor(author.id)}>
            {author.username}
          </Text>
          {'  '}
          <Text style={styles.muted}>{formatTimeAgo(comment.createdAt, now)}</Text>
        </Text>
        <Text style={[type.body, styles.text]}>{comment.text}</Text>
      </View>
      <Pressable
        onPress={onMore}
        hitSlop={12}
        accessibilityRole="button"
        accessibilityLabel={t.feed.more}
        testID="comment-more"
      >
        <Ionicons name="ellipsis-horizontal" size={18} color={colors.textMuted} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  header: { paddingHorizontal: spacing.xl, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  context: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingBottom: spacing.md },
  muted: { color: colors.textMuted },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  list: { padding: spacing.xl, gap: spacing.xl, flexGrow: 1 },
  row: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  body: { flex: 1, gap: 2 },
  meta: { color: colors.text },
  name: { fontWeight: '800' },
  text: { color: colors.text },
  inputBar: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    gap: spacing.xs,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.bg,
  },
  inputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm },
  input: {
    flex: 1,
    color: colors.text,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.lg,
    paddingTop: 11,
    paddingBottom: 11,
    minHeight: 46,
    maxHeight: 120,
  },
  send: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendDisabled: { opacity: 0.35 },
  error: { color: colors.danger },
  counter: { color: colors.textMuted, alignSelf: 'flex-end', marginRight: 54 },
});
