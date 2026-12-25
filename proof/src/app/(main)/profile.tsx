import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable } from 'react-native';

import { AvatarSheet, type AvatarChoice } from '@/components/AvatarSheet';
import { ProfileView } from '@/components/ProfileView';
import { OwnPostSheet } from '@/components/OwnPostSheet';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';

import { dataStore } from '@/data';
import type { Post } from '@/data/types';
import { useFocusData } from '@/hooks/useFocusData';
import { t } from '@/i18n';
import { calendarFrom } from '@/lib/calendar';
import { pickAvatar } from '@/services/avatarPicker';
import { colors } from '@/theme';
import { berlinDate } from '@/verification/time';

async function loadProfile() {
  const me = await dataStore.getMyProfile();
  if (!me) return { me, posts: [], bests: [], proofDays: [] };
  const [posts, bests, proofDays] = await Promise.all([
    dataStore.getPostsOfUser(me.id),
    dataStore.getPersonalBests(me.id),
    dataStore.getProofDays(me.id, calendarFrom(berlinDate(new Date()))),
  ]);
  return { me, posts, bests, proofDays };
}

export default function ProfileScreen() {
  const router = useRouter();
  const { data, refresh } = useFocusData(loadProfile);
  const [selected, setSelected] = useState<Post | null>(null);
  const [avatarSheet, setAvatarSheet] = useState(false);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [avatarMessage, setAvatarMessage] = useState<string | null>(null);
  const me = data?.me;
  if (!me) return <Screen>{null}</Screen>;

  const chooseAvatar = async (choice: AvatarChoice) => {
    setAvatarSheet(false);
    setAvatarMessage(null);
    try {
      if (choice === 'remove') {
        setAvatarBusy(true);
        await dataStore.removeAvatar();
      } else {
        // On the phone the system picker opens once the sheet is gone; the browser needs the tap itself.
        if (Platform.OS !== 'web') await new Promise((resolve) => setTimeout(resolve, 400));
        const picked = await pickAvatar(choice);
        if (picked.status === 'denied') {
          setAvatarMessage(choice === 'camera' ? t.avatar.deniedCamera : t.avatar.deniedLibrary);
          return;
        }
        if (picked.status !== 'picked') return;
        setAvatarBusy(true);
        await dataStore.setAvatar(picked.uri);
      }
      await refresh();
    } catch {
      setAvatarMessage(t.avatar.failed);
    } finally {
      setAvatarBusy(false);
    }
  };

  return (
    <Screen scroll bottomInset={false}>
      <ScreenHeader
        title={t.tabs.profile}
        right={
          <Pressable
            onPress={() => router.push('/settings')}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel={t.profile.settings}
          >
            <Ionicons name="settings-outline" size={26} color={colors.text} />
          </Pressable>
        }
      />
      <ProfileView
        profile={me}
        posts={data.posts}
        bests={data.bests}
        proofDays={data.proofDays}
        own
        onPressPost={(item) => setSelected(item.post)}
        onPressAvatar={() => setAvatarSheet(true)}
        avatarBusy={avatarBusy}
        avatarMessage={avatarMessage}
      />
      <AvatarSheet
        visible={avatarSheet}
        hasAvatar={!!me.avatarUrl}
        onClose={() => setAvatarSheet(false)}
        onChoose={(choice) => void chooseAvatar(choice)}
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
