import { Pressable, StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/Avatar';
import { EmptyState } from '@/components/EmptyState';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Text } from '@/components/Text';
import { dataStore } from '@/data';
import { useFocusData } from '@/hooks/useFocusData';
import { t } from '@/i18n';
import { colors, radius, spacing, type } from '@/theme';

export default function BlockedUsersScreen() {
  const { data, loading, refresh } = useFocusData(() => dataStore.listBlockedUsers());

  return (
    <Screen scroll>
      <ScreenHeader back title={t.settings.blocked} />
      {!loading && (data ?? []).length === 0 ? (
        <EmptyState icon="ban-outline" title={t.settings.blockedEmpty} />
      ) : (
        <View style={styles.list}>
          {(data ?? []).map((user) => (
            <View key={user.id} style={styles.row}>
              <Avatar username={user.username} size={40} />
              <Text style={[type.bodyBold, styles.name]}>{user.username}</Text>
              <Pressable
                accessibilityRole="button"
                onPress={async () => {
                  await dataStore.unblockUser(user.id);
                  await refresh();
                }}
                style={styles.unblock}
              >
                <Text style={[type.caption, styles.unblockText]}>{t.settings.unblock}</Text>
              </Pressable>
            </View>
          ))}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.md, marginTop: spacing.lg },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
  },
  name: { flex: 1, color: colors.text },
  unblock: {
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceAlt,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  unblockText: { color: colors.text },
});
