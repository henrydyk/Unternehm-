import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter, type Href } from 'expo-router';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Avatar } from '@/components/Avatar';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { dataStore } from '@/data';
import { useFocusData } from '@/hooks/useFocusData';
import { t } from '@/i18n';
import { showDevTools } from '@/lib/devTools';
import { colors, radius, spacing, type } from '@/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

export default function SettingsScreen() {
  const { data: me } = useFocusData(() => dataStore.getMyProfile());

  return (
    <Screen scroll>
      <ScreenHeader back title={t.settings.title} />

      {me ? (
        <View style={styles.account}>
          <Avatar username={me.username} size={48} />
          <View>
            <Text style={[type.caption, styles.muted]}>{t.settings.loggedInAs}</Text>
            <Text style={[type.heading, styles.text]}>{me.username}</Text>
          </View>
        </View>
      ) : null}

      <View style={styles.group}>
        <Row icon="shield-checkmark-outline" label={t.settings.privacy} href="/settings/privacy" />
        <Row icon="ban-outline" label={t.settings.blocked} href="/settings/blocked" />
      </View>

      <View style={styles.group}>
        {dataStore.backend === 'local' ? (
          <Row icon="swap-horizontal-outline" label={t.settings.switchUser} onPress={() => dataStore.signOut()} />
        ) : null}
        <Row
          icon="trash-outline"
          label={t.settings.deleteAccount}
          href="/settings/delete-account"
          danger
        />
      </View>

      {dataStore.backend === 'local' ? (
        <View style={styles.dev}>
          <Text style={[type.caption, styles.muted]}>{t.settings.prototypeNote}</Text>
          {showDevTools ? (
            <Pressable onPress={() => dataStore.resetPrototypeData()} hitSlop={8}>
              <Text style={[type.caption, styles.devLink]}>{t.settings.resetPrototype}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </Screen>
  );
}

function Row({
  icon,
  label,
  href,
  onPress,
  danger = false,
}: {
  icon: IconName;
  label: string;
  href?: Href;
  onPress?: () => void;
  danger?: boolean;
}) {
  const router = useRouter();
  const color = danger ? colors.danger : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => (href ? router.push(href) : onPress?.())}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <Ionicons name={icon} size={22} color={color} />
      <Text style={[type.bodyBold, styles.rowLabel, { color }]}>{label}</Text>
      {href ? <Ionicons name="chevron-forward" size={18} color={colors.textDim} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  account: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginVertical: spacing.xl },
  muted: { color: colors.textMuted },
  text: { color: colors.text },
  group: { backgroundColor: colors.surface, borderRadius: radius.lg, marginBottom: spacing.lg, overflow: 'hidden' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
  },
  rowLabel: { flex: 1 },
  pressed: { backgroundColor: colors.surfaceAlt },
  dev: { alignItems: 'center', gap: spacing.sm, marginTop: spacing.xl },
  devLink: { color: colors.accent },
});
