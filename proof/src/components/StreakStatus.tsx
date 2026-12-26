import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/Text';
import type { PublicProfile } from '@/data/types';
import { useNow } from '@/hooks/useNow';
import { t } from '@/i18n';
import { formatCountdown } from '@/lib/format';
import { colors, radius, spacing, type } from '@/theme';
import { effectiveStreak, streakStatus } from '@/verification/streak';
import { berlinDate, msUntilBerlinMidnight } from '@/verification/time';

type StreakFields = Pick<PublicProfile, 'streakCurrent' | 'lastProofDate'>;

/**
 * Where my hard streak stands today (Europe/Berlin): done, ends at midnight
 * (with a countdown), or none yet. Updates every 30 s.
 */
export function StreakStatus({ profile }: { profile: StreakFields }) {
  const now = new Date(useNow(true, 30_000));
  const today = berlinDate(now);
  const streak = effectiveStreak(profile.streakCurrent, profile.lastProofDate, today);
  const status = streakStatus(profile.streakCurrent, profile.lastProofDate, today);

  if (status === 'atRisk') {
    const left = formatCountdown(msUntilBerlinMidnight(now));
    return (
      <View style={[styles.box, styles.atRisk]} accessibilityRole="alert" testID="streak-at-risk">
        <Ionicons name="hourglass-outline" size={22} color={colors.warning} />
        <View style={styles.grow}>
          <Text style={[type.bodyBold, { color: colors.warning }]}>{t.streak.atRiskTitle}</Text>
          <Text style={[type.caption, styles.text]}>{t.streak.atRiskText(left, streak)}</Text>
        </View>
      </View>
    );
  }

  if (status === 'safe') {
    return (
      <View style={styles.box} testID="streak-safe">
        <Ionicons name="checkmark-circle" size={22} color={colors.success} />
        <Text style={[type.bodyBold, styles.grow, { color: colors.success }]}>{t.streak.safe(streak)}</Text>
      </View>
    );
  }

  return (
    <View style={styles.box} testID="streak-none">
      <Ionicons name="flame-outline" size={22} color={colors.textMuted} />
      <Text style={[type.body, styles.grow, styles.muted]}>{t.streak.none}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
  },
  atRisk: { borderWidth: 1, borderColor: colors.warning },
  grow: { flex: 1 },
  text: { color: colors.text, marginTop: 2 },
  muted: { color: colors.textMuted },
});
