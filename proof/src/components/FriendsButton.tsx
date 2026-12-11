import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { dataStore } from '@/data';
import { useFocusData } from '@/hooks/useFocusData';
import { t } from '@/i18n';
import { colors, radius, type } from '@/theme';

/** Header icon to the friends screen, with the number of incoming requests. */
export function FriendsButton() {
  const router = useRouter();
  const { data } = useFocusData(() => dataStore.listFriendRequests());
  const incoming = data?.filter((r) => r.direction === 'incoming').length ?? 0;

  return (
    <Pressable
      onPress={() => router.push('/friends')}
      hitSlop={12}
      accessibilityRole="button"
      accessibilityLabel={incoming > 0 ? t.friends.openWithRequests(incoming) : t.friends.open}
      testID="open-friends"
    >
      <Ionicons name="people-outline" size={28} color={colors.text} />
      {incoming > 0 ? (
        <View style={styles.badge}>
          <Text style={[type.caption, styles.badgeText]}>{incoming > 9 ? '9+' : incoming}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  badge: {
    position: 'absolute',
    top: -4,
    right: -8,
    minWidth: 20,
    height: 20,
    paddingHorizontal: 5,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.bg,
  },
  badgeText: { color: colors.accentText, fontSize: 11, lineHeight: 13, fontWeight: '900' },
});
