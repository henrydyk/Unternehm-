import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { FriendsButton } from '@/components/FriendsButton';
import { ProfileView } from '@/components/ProfileView';
import { OwnPostSheet } from '@/components/OwnPostSheet';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';

import { dataStore } from '@/data';
import type { Post } from '@/data/types';
import { useFocusData } from '@/hooks/useFocusData';
import { t } from '@/i18n';
import { colors, spacing } from '@/theme';

async function loadProfile() {
  const me = await dataStore.getMyProfile();
  const [posts, bests] = me
    ? await Promise.all([dataStore.getPostsOfUser(me.id), dataStore.getPersonalBests(me.id)])
    : [[], []];
  return { me, posts, bests };
}

export default function ProfileScreen() {
  const router = useRouter();
  const { data, refresh } = useFocusData(loadProfile);
  const [selected, setSelected] = useState<Post | null>(null);
  const me = data?.me;
  if (!me) return <Screen>{null}</Screen>;

  return (
    <Screen scroll bottomInset={false}>
      <ScreenHeader
        title={me.username}
        right={
          <View style={styles.actions}>
            <FriendsButton />
            <Pressable
              onPress={() => router.push('/settings')}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel={t.profile.settings}
            >
              <Ionicons name="settings-outline" size={26} color={colors.text} />
            </Pressable>
          </View>
        }
      />
      <ProfileView
        profile={me}
        posts={data.posts}
        bests={data.bests}
        own
        onPressPost={(item) => setSelected(item.post)}
      />
      <OwnPostSheet
        key={selected?.id ?? 'closed'}
        post={selected}
        onClose={() => setSelected(null)}
        onChanged={() => void refresh()}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', alignItems: 'center', gap: spacing.xl },
});
