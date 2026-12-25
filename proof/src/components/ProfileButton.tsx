import { useRouter } from 'expo-router';
import { Pressable } from 'react-native';

import { t } from '@/i18n';

import { Avatar } from './Avatar';

/** Own avatar in the home header: opens the profile. */
export function ProfileButton({ username }: { username: string }) {
  const router = useRouter();
  return (
    <Pressable
      onPress={() => router.navigate('/profile')}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={t.tabs.profile}
      testID="open-profile"
      style={({ pressed }) => pressed && { opacity: 0.7 }}
    >
      <Avatar username={username} size={34} />
    </Pressable>
  );
}
