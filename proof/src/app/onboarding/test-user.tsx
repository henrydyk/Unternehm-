import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/Avatar';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { SportIcon } from '@/components/SportIcon';
import { FONT_SCALE, Text } from '@/components/Text';
import { dataStore } from '@/data';
import { useFocusData } from '@/hooks/useFocusData';
import { t } from '@/i18n';
import { colors, radius, spacing, type } from '@/theme';
import { effectiveStreak } from '@/verification/streak';
import { berlinDate } from '@/verification/time';

/** Prototype replacement for Apple/Google sign-in. */
export default function TestUserScreen() {
  const { data } = useFocusData(() => dataStore.listTestUsers());
  const [busy, setBusy] = useState<string | null>(null);
  const today = berlinDate(new Date());

  return (
    <Screen scroll>
      <ScreenHeader back title={t.onboarding.pickTestUser} />
      <Text style={[type.body, styles.hint]}>{t.onboarding.pickTestUserHint}</Text>
      <View style={styles.list}>
        {(data ?? []).map((user) => {
          const streak = effectiveStreak(user.streakCurrent, user.lastProofDate, today);
          return (
            <Pressable
              key={user.id}
              accessibilityRole="button"
              accessibilityLabel={user.username}
              disabled={busy !== null}
              onPress={async () => {
                setBusy(user.id);
                // The root guard switches to the tabs once the session changes.
                await dataStore.signInAsTestUser(user.id);
              }}
              style={({ pressed }) => [styles.row, pressed && styles.pressed]}
            >
              <Avatar username={user.username} size={48} />
              <View style={styles.info}>
                <Text style={[type.bodyBold, styles.name]} maxFontSizeMultiplier={FONT_SCALE.tight}>
                  {user.username}
                </Text>
                <View style={styles.sports}>
                  {user.favoriteSports.map((s) => (
                    <SportIcon key={s} sport={s} size={16} />
                  ))}
                </View>
              </View>
              {busy === user.id ? (
                <ActivityIndicator color={colors.text} />
              ) : (
                <View style={styles.streak}>
                  <Ionicons name="flame" size={18} color={streak > 0 ? colors.accent : colors.textDim} />
                  <Text style={[type.numberSm, { color: streak > 0 ? colors.text : colors.textDim }]}>
                    {streak}
                  </Text>
                </View>
              )}
            </Pressable>
          );
        })}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hint: { color: colors.textMuted, marginBottom: spacing.xl },
  list: { gap: spacing.md },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
  },
  pressed: { opacity: 0.7 },
  info: { flex: 1, gap: 4 },
  name: { color: colors.text },
  sports: { flexDirection: 'row', gap: spacing.sm },
  streak: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});
