import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter, type Href } from 'expo-router';
import { useState, type ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/Avatar';
import { useLanguage } from '@/components/LanguageProvider';
import { ReminderSettings } from '@/components/ReminderSettings';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Sheet, SheetAction } from '@/components/Sheet';
import { FONT_SCALE, FontCap, Text } from '@/components/Text';
import { VisibilityPicker } from '@/components/VisibilityPicker';
import { dataStore } from '@/data';
import type { PostVisibility } from '@/data/types';
import { useFocusData } from '@/hooks/useFocusData';
import { t, type LanguageSetting } from '@/i18n';
import { errorText } from '@/lib/errors';
import { showDevTools } from '@/lib/devTools';
import { colors, radius, spacing, type } from '@/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

export default function SettingsScreen() {
  const { data: me, refresh } = useFocusData(() => dataStore.getMyProfile());
  const { data: moderator } = useFocusData(() => dataStore.isModerator().catch(() => false));
  // Shown at once; the stored value follows.
  const [pending, setPending] = useState<PostVisibility | null>(null);
  const [failed, setFailed] = useState<unknown>(null);
  const language = useLanguage();
  const [picking, setPicking] = useState(false);
  const pickLanguage = (setting: LanguageSetting) => {
    setPicking(false);
    if (setting !== language.setting) void language.change(setting, '/settings');
  };

  const changeDefault = async (visibility: PostVisibility) => {
    setPending(visibility);
    setFailed(null);
    try {
      await dataStore.setDefaultPostVisibility(visibility);
      await refresh();
    } catch (e) {
      setFailed(e);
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
            {failed ? errorText(failed, t.visibility.failed) : t.visibility.defaultHint}
          </Text>
        </View>
      ) : null}

      {me ? <ReminderSettings streak={me} /> : null}

      <View style={styles.group}>
        <Row
          icon="language-outline"
          label={t.settings.language}
          value={t.settings.languageOptions[language.setting]}
          onPress={() => setPicking(true)}
          testID="settings-language"
        />
      </View>

      {moderator ? (
        <View style={styles.group}>
          <Row icon="flag-outline" label={t.review.title} href="/moderation" testID="settings-moderation" />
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
        <Row icon="trash-outline" label={t.settings.deleteAccount} href="/settings/delete-account" danger />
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

      <Sheet
        visible={picking}
        onClose={() => setPicking(false)}
        title={t.settings.language}
        message={t.settings.languageHint}
      >
        {(['auto', 'de', 'en'] as const).map((option) => (
          <SheetAction
            key={option}
            label={t.settings.languageOptions[option]}
            icon={
              option === language.setting
                ? 'checkmark'
                : option === 'auto'
                  ? 'phone-portrait-outline'
                  : 'language-outline'
            }
            onPress={() => pickLanguage(option)}
          />
        ))}
        <SheetAction label={t.common.cancel} onPress={() => setPicking(false)} />
      </Sheet>
    </Screen>
  );
}

function Row({
  icon,
  label,
  value,
  href,
  onPress,
  danger = false,
  testID,
}: {
  icon: IconName;
  label: string;
  /** Current choice, right-aligned. */
  value?: string;
  href?: Href;
  onPress?: () => void;
  danger?: boolean;
  testID?: string;
}) {
  const router = useRouter();
  const color = danger ? colors.danger : colors.text;
  return (
    <FontCap max={FONT_SCALE.tight}>
      <Pressable
        accessibilityRole="button"
        onPress={() => (href ? router.push(href) : onPress?.())}
        style={({ pressed }) => [styles.row, pressed && styles.pressed]}
        testID={testID}
      >
        <Ionicons name={icon} size={22} color={color} />
        <Text style={[type.bodyBold, styles.rowLabel, { color }]}>{label}</Text>
        {value ? <Text style={[type.body, styles.muted]}>{value}</Text> : null}
        {href || value ? <Ionicons name="chevron-forward" size={18} color={colors.textDim} /> : null}
      </Pressable>
    </FontCap>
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
