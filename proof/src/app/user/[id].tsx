import Ionicons from '@expo/vector-icons/Ionicons';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/Avatar';
import { EmptyState } from '@/components/EmptyState';
import { ModerationSheet, type ExtraAction } from '@/components/ModerationSheet';
import { PostGrid, ProfileView } from '@/components/ProfileView';
import { RelationAction } from '@/components/RelationAction';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Text } from '@/components/Text';
import { dataStore } from '@/data';
import { useSession } from '@/data/session';
import type { UserRef } from '@/data/types';
import { useFocusData } from '@/hooks/useFocusData';
import { t } from '@/i18n';
import { errorText } from '@/lib/errors';
import { calendarFrom } from '@/lib/calendar';
import { colors, spacing, type } from '@/theme';
import { berlinDate } from '@/verification/time';

async function loadUser(id: string) {
  const [profile, posts] = await Promise.all([dataStore.getProfile(id), dataStore.getPostsOfUser(id)]);
  // Strangers: only the name (like the search) and their public posts. Bests
  // and the calendar belong to the private profile, like the streak.
  if (!profile) return { profile, posts, stranger: await dataStore.getUser(id), bests: [], proofDays: [] };
  const [bests, proofDays] = await Promise.all([
    dataStore.getPersonalBests(id),
    dataStore.getProofDays(id, calendarFrom(berlinDate(new Date()))),
  ]);
  return { profile, posts, stranger: null, bests, proofDays };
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
  const [failed, setFailed] = useState<unknown>(null);
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));

  if (id === me) return <Redirect href="/profile" />;
  if (loading || !data) return <Screen>{null}</Screen>;

  const { profile, posts, stranger, bests, proofDays } = data;
  const user: UserRef | null = profile ?? (stranger && { ...stranger, avatarUrl: null });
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
    setFailed(null);
    try {
      await action();
      await refresh();
    } catch (e) {
      setFailed(e);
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
        <ProfileView profile={profile} posts={posts} bests={bests} proofDays={proofDays} />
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
            {failed ? <Text style={[type.caption, styles.error]}>{errorText(failed, t.user.actionFailed)}</Text> : null}
            <Text style={[type.caption, styles.muted, styles.center]}>{t.user.strangerText}</Text>
          </View>
          <Text style={[type.section, styles.section, { color: colors.text }]}>{t.user.publicTitle}</Text>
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

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xl },
  text: { color: colors.text },
  muted: { color: colors.textMuted },
  center: { textAlign: 'center' },
  error: { color: colors.danger },
  section: { marginBottom: spacing.md },
});
