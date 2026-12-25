import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter, type Href } from 'expo-router';
import { useState, type ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Avatar } from '@/components/Avatar';
import { ReminderSettings } from '@/components/ReminderSettings';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { VisibilityPicker } from '@/components/VisibilityPicker';
import { dataStore } from '@/data';
import type { PostVisibility } from '@/data/types';
import { useFocusData } from '@/hooks/useFocusData';
import { t } from '@/i18n';
import { showDevTools } from '@/lib/devTools';
import { colors, radius, spacing, type } from '@/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

export default function SettingsScreen() {
  const { data: me, refresh } = useFocusData(() => dataStore.getMyProfile());
  // Shown at once; the stored value follows.
  const [pending, setPending] = useState<PostVisibility | null>(null);
  const [failed, setFailed] = useState(false);

  const changeDefault = async (visibility: PostVisibility) => {
    setPending(visibility);
    setFailed(false);
    try {
      await dataStore.setDefaultPostVisibility(visibility);
      await refresh();
    } catch {
      setFailed(true);
    } finally {
      setPending(null);
    }
  };

  return (
    <Screen scroll>
      <ScreenHeader back title={t.settings.title} />

      {me ? (
        <View style={styles.account}>
          <Avatar username={me.username} uri={me.avatarUrl} size={48} />
          <View>
            <Text style={[type.caption, styles.muted]}>{t.settings.loggedInAs}</Text>
            <Text style={[type.heading, styles.text]}>{me.username}</Text>
          </View>
        </View>
      ) : null}

      {me ? (
        <View style={styles.visibility}>
          <Text style={[type.section, styles.text]}>{t.visibility.defaultTitle}</Text>
          <VisibilityPicker
            value={pending ?? me.defaultPostVisibility}
            onChange={(v) => void changeDefault(v)}
            disabled={pending !== null}
          />
          <Text style={[type.caption, failed ? styles.error : styles.dim]}>
            {failed ? t.visibility.failed : t.visibility.defaultHint}
          </Text>
        </View>
      ) : null}

      {me ? <ReminderSettings streak={me} /> : null}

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
  dim: { color: colors.textDim },
  error: { color: colors.danger },
  text: { color: colors.text },
  visibility: { gap: spacing.sm, marginBottom: spacing.xl },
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
