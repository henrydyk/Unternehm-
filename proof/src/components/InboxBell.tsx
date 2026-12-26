import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { FONT_SCALE, FontCap, Text } from '@/components/Text';
import { dataStore } from '@/data';
import { unreadCount } from '@/data/inbox';
import { useFocusData } from '@/hooks/useFocusData';
import { t } from '@/i18n';
import { loadInboxSeen } from '@/services/inboxSeen';
import { colors, radius } from '@/theme';

async function loadUnread(): Promise<number> {
  const me = dataStore.getSessionUserId();
  if (!me) return 0;
  const [items, seenAt] = await Promise.all([dataStore.getInbox(), loadInboxSeen(me)]);
  return unreadCount(items, seenAt);
}

/** Bell in the feed header; a red number for what came since I last looked. */
export function InboxBell() {
  const router = useRouter();
  const { data: unread = 0 } = useFocusData(loadUnread);
  return (
    <FontCap max={FONT_SCALE.tight}>
      <Pressable
        onPress={() => router.push('/inbox')}
        accessibilityRole="button"
        accessibilityLabel={t.inbox.bell(unread)}
        hitSlop={10}
        style={styles.bell}
        testID="inbox-bell"
      >
        <Ionicons name={unread > 0 ? 'notifications' : 'notifications-outline'} size={24} color={colors.text} />
        {unread > 0 ? (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{unread > 9 ? '9+' : unread}</Text>
          </View>
        ) : null}
      </Pressable>
    </FontCap>
  );
}

const styles = StyleSheet.create({
  bell: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  badge: {
    position: 'absolute',
    top: -2,
    right: -6,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { color: colors.text, fontSize: 11, fontWeight: '800' },
});
