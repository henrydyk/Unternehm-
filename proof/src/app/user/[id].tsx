import Ionicons from '@expo/vector-icons/Ionicons';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Avatar } from '@/components/Avatar';
import { EmptyState } from '@/components/EmptyState';
import { ModerationSheet, type ExtraAction } from '@/components/ModerationSheet';
import { Pill } from '@/components/Pill';
import { PostGrid, ProfileView } from '@/components/ProfileView';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { dataStore } from '@/data';
import { useSession } from '@/data/session';
import type { FriendRelation, UserRef } from '@/data/types';
import { useFocusData } from '@/hooks/useFocusData';
import { t } from '@/i18n';
import { colors, spacing, type } from '@/theme';

async function loadUser(id: string) {
  const [profile, posts] = await Promise.all([dataStore.getProfile(id), dataStore.getPostsOfUser(id)]);
  // Strangers: only the name (like the search) and their public posts.
  const stranger = profile ? null : await dataStore.getUser(id);
  return { profile, posts, stranger };
}

/**
 * A friend's profile, with ⋯ → Freundschaft beenden / Melden / Blockieren.
 * Strangers: name, friend request and public proofs only. Blocked or unknown: nothing.
 */
export default function UserProfileScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { userId: me } = useSession();
  const { data, loading, refresh } = useFocusData(() => loadUser(id));
  const [menuOpen, setMenuOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));

  if (id === me) return <Redirect href="/profile" />;
  if (loading || !data) return <Screen>{null}</Screen>;

  const { profile, posts, stranger } = data;
  const user: UserRef | null = profile ?? stranger;
  if (!user) {
    return (
      <Screen>
        <ScreenHeader back />
        <EmptyState icon="lock-closed-outline" title={t.user.privateTitle} text={t.user.privateText} />
      </Screen>
    );
  }

  const act = async (action: () => Promise<unknown>) => {
    setBusy(true);
    setFailed(false);
    try {
      await action();
      await refresh();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  const removeFriend: ExtraAction = {
    label: t.friends.remove,
    icon: 'person-remove-outline',
    destructive: true,
    confirm: {
      title: t.friends.removeTitle(user.username),
      message: t.friends.removeText,
      label: t.friends.removeConfirm,
    },
    onPress: async () => {
      await dataStore.removeFriendship(user.id);
      leave();
    },
  };

  return (
    <Screen scroll>
      <ScreenHeader
        back
        title={user.username}
        right={
          <Pressable
            onPress={() => setMenuOpen(true)}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel={t.feed.more}
            testID="profile-more"
          >
            <Ionicons name="ellipsis-horizontal" size={26} color={colors.text} />
          </Pressable>
        }
      />
      {profile ? (
        <ProfileView profile={profile} posts={posts} />
      ) : stranger ? (
        <>
          <View style={styles.hero}>
            <Avatar username={stranger.username} size={56} />
            <Text style={[type.heading, styles.text]}>{stranger.username}</Text>
            <RelationAction
              relation={stranger.relation}
              busy={busy}
              onAdd={() => act(() => dataStore.sendFriendRequest(stranger.id))}
              onAccept={() => act(() => dataStore.acceptFriendRequest(stranger.id))}
              onWithdraw={() => act(() => dataStore.removeFriendship(stranger.id))}
            />
            {failed ? <Text style={[type.caption, styles.error]}>{t.user.actionFailed}</Text> : null}
            <Text style={[type.caption, styles.muted, styles.center]}>{t.user.strangerText}</Text>
          </View>
          <Text style={[type.label, styles.muted, styles.section]}>{t.user.publicTitle}</Text>
          <PostGrid posts={posts} emptyText={t.user.noPublicPosts} />
        </>
      ) : null}
      <ModerationSheet
        key={menuOpen ? 'open' : 'closed'}
        target={menuOpen ? { type: 'profile', id: user.id, user } : null}
        onClose={() => setMenuOpen(false)}
        onBlocked={leave}
        extraActions={profile ? [removeFriend] : []}
      />
    </Screen>
  );
}

function RelationAction({
  relation,
  busy,
  onAdd,
  onAccept,
  onWithdraw,
}: {
  relation: FriendRelation;
  busy: boolean;
  onAdd: () => void;
  onAccept: () => void;
  onWithdraw: () => void;
}) {
  const actions: Record<FriendRelation, ReactNode> = {
    none: <Pill label={t.friends.add} icon="person-add-outline" primary disabled={busy} onPress={onAdd} testID="user-add" />,
    incoming: <Pill label={t.friends.accept} icon="checkmark" primary disabled={busy} onPress={onAccept} />,
    outgoing: (
      <View style={styles.requested}>
        <Text style={[type.caption, styles.muted]}>{t.friends.requested}</Text>
        <Pill label={t.friends.withdraw} disabled={busy} onPress={onWithdraw} />
      </View>
    ),
    friends: null,
  };
  return actions[relation];
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xl },
  text: { color: colors.text },
  muted: { color: colors.textMuted },
  center: { textAlign: 'center' },
  error: { color: colors.danger },
  section: { marginBottom: spacing.md },
  requested: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
});
