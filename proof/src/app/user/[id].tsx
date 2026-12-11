import Ionicons from '@expo/vector-icons/Ionicons';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable } from 'react-native';

import { EmptyState } from '@/components/EmptyState';
import { ModerationSheet } from '@/components/ModerationSheet';
import { ProfileView } from '@/components/ProfileView';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { dataStore } from '@/data';
import { useSession } from '@/data/session';
import { useFocusData } from '@/hooks/useFocusData';
import { t } from '@/i18n';
import { colors } from '@/theme';

/** A friend's profile, with ⋯ → Freundschaft beenden / Melden / Blockieren. Strangers see nothing. */
export default function UserProfileScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { userId: me } = useSession();
  const { data, loading } = useFocusData(async () => {
    const profile = await dataStore.getProfile(id);
    const posts = profile ? await dataStore.getPostsOfUser(id) : [];
    return { profile, posts };
  });
  const [menuOpen, setMenuOpen] = useState(false);
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));

  if (id === me) return <Redirect href="/profile" />;
  if (loading || !data) return <Screen>{null}</Screen>;

  const { profile } = data;
  if (!profile) {
    return (
      <Screen>
        <ScreenHeader back />
        <EmptyState icon="lock-closed-outline" title={t.user.privateTitle} text={t.user.privateText} />
      </Screen>
    );
  }

  return (
    <Screen scroll>
      <ScreenHeader
        back
        title={profile.username}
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
      <ProfileView profile={profile} posts={data.posts} />
      <ModerationSheet
        key={menuOpen ? 'open' : 'closed'}
        target={menuOpen ? { type: 'profile', id: profile.id, user: profile } : null}
        onClose={() => setMenuOpen(false)}
        onBlocked={leave}
        extraActions={[
          {
            label: t.friends.remove,
            icon: 'person-remove-outline',
            destructive: true,
            confirm: {
              title: t.friends.removeTitle(profile.username),
              message: t.friends.removeText,
              label: t.friends.removeConfirm,
            },
            onPress: async () => {
              await dataStore.removeFriendship(profile.id);
              leave();
            },
          },
        ]}
      />
    </Screen>
  );
}
