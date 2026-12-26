import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, View } from 'react-native';

import { FONT_SCALE, FontCap, Text } from '@/components/Text';
import { t } from '@/i18n';
import { earnedMilestones, nextMilestone, STREAK_MILESTONES } from '@/lib/badges';
import { colors, radius, spacing, type } from '@/theme';

interface StreakBadgesProps {
  streakBest: number;
  /** The running streak (0 when broken): progress towards the next badge. */
  streak: number;
}

/** Eight streak badges (3 … 365 days) and the way to the next one. */
export function StreakBadges({ streakBest, streak }: StreakBadgesProps) {
  const earned = earnedMilestones(streakBest);
  const next = nextMilestone(streakBest);
  return (
    <FontCap max={FONT_SCALE.tight}>
      <View style={styles.card} testID="streak-badges">
        <View style={styles.header}>
          <Text style={[type.section, styles.text]}>{t.badges.title}</Text>
          <Text style={[type.caption, styles.text]}>{t.badges.count(earned.length, STREAK_MILESTONES.length)}</Text>
        </View>
        <View style={styles.grid}>
          {STREAK_MILESTONES.map((days) => (
            <View key={days} style={styles.cell}>
              <Badge days={days} earned={streakBest >= days} next={days === next} />
            </View>
          ))}
        </View>
        {next ? (
          <View style={styles.progressBlock}>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${Math.min(100, (streak / next) * 100)}%` }]} />
            </View>
            <Text style={[type.caption, styles.muted]}>{t.badges.next(next, Math.max(1, next - streak))}</Text>
          </View>
        ) : (
          <Text style={[type.caption, styles.muted]}>{t.badges.all}</Text>
        )}
      </View>
    </FontCap>
  );
}

export function Badge({ days, earned, next = false }: { days: number; earned: boolean; next?: boolean }) {
  return (
    <FontCap max={FONT_SCALE.tight}>
      <View
        style={[styles.badge, earned ? styles.earned : styles.locked, next && styles.next]}
        accessible
        accessibilityLabel={t.badges.a11y(days, earned)}
      >
        <Ionicons name="flame" size={14} color={earned ? colors.accentText : colors.textDim} />
        <Text style={[styles.days, { color: earned ? colors.accentText : colors.textMuted }]}>{days}</Text>
        <Text style={[styles.unit, { color: earned ? colors.accentText : colors.textDim }]}>{t.badges.unit}</Text>
      </View>
    </FontCap>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.md },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  muted: { color: colors.textMuted },
  text: { color: colors.text },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  cell: { width: '22.5%', flexGrow: 1 },
  badge: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  earned: { backgroundColor: colors.accent },
  locked: { backgroundColor: colors.surfaceAlt },
  next: { borderWidth: 1.5, borderColor: colors.accent, borderStyle: 'dashed' },
  days: { fontSize: 22, fontWeight: '800', lineHeight: 26, fontVariant: ['tabular-nums'] },
  unit: { fontSize: 9, fontWeight: '700', letterSpacing: 1 },
  progressBlock: { gap: spacing.xs },
  track: { height: 6, borderRadius: 3, backgroundColor: colors.surfaceAlt, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3, backgroundColor: colors.accent },
});
