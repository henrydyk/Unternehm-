import { StyleSheet, View } from 'react-native';

import { FONT_SCALE, FontCap, Text } from '@/components/Text';
import type { TrackPoint } from '@/data/types';
import { t } from '@/i18n';
import { colors, radius, spacing, type } from '@/theme';
import { RULES } from '@/verification/rules';

/** Small pill: is the GPS good enough to count? */
export function GpsBadge({ fix }: { fix: TrackPoint | null }) {
  const accuracy = fix?.accuracy == null ? null : Math.round(fix.accuracy);
  const good = accuracy !== null && accuracy <= RULES.gps.maxAccuracyM;
  const tint = accuracy === null ? colors.textDim : good ? colors.success : colors.warning;
  const label =
    accuracy === null ? t.activity.gps.searching : good ? t.activity.gps.good(accuracy) : t.activity.gps.weak(accuracy);
  return (
    <FontCap max={FONT_SCALE.tight}>
      <View style={[styles.pill, { borderColor: tint }]} accessibilityLiveRegion="polite">
        <View style={[styles.dot, { backgroundColor: tint }]} />
        <Text style={[type.caption, { color: tint }]}>{label}</Text>
      </View>
    </FontCap>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.xs,
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
});
