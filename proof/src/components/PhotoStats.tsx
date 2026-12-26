import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';

import { FONT_SCALE, FontCap, Text } from '@/components/Text';
import type { Activity, LatLng, RecordKind } from '@/data/types';
import { t } from '@/i18n';
import { recordLabels } from '@/lib/records';
import { colors, radius, spacing } from '@/theme';

import { RouteLine } from './RouteLine';
import { statsFor } from './StatCard';

const ROUTE_SIZE = 64;

interface PhotoStatsProps {
  activity: Activity;
  /** The trimmed public route, as a small line sticker. */
  route?: readonly LatLng[] | null;
  records?: readonly RecordKind[];
}

/** The proof on the photo itself: stats in big white numbers over a dark fade, the route as a sticker. */
export function PhotoStats({ activity, route, records = [] }: PhotoStatsProps) {
  const stats = statsFor(activity);
  return (
    <FontCap max={FONT_SCALE.tight}>
      <View style={styles.wrap} pointerEvents="none">
        <LinearGradient
          colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.55)', 'rgba(0,0,0,0.8)']}
          locations={[0, 0.5, 1]}
          style={StyleSheet.absoluteFill}
        />
        {records.length > 0 ? (
          <View style={styles.record} testID="post-record">
            <Ionicons name="trophy" size={13} color={colors.record} />
            <Text style={styles.recordText} numberOfLines={1}>
              {t.records.newRecord(recordLabels(records))}
            </Text>
          </View>
        ) : null}
        <View style={styles.row}>
          <View style={styles.stats}>
            {stats.map((s) => (
              <View key={s.label} style={styles.stat}>
                <View style={styles.valueRow}>
                  <Text style={styles.value} numberOfLines={1} adjustsFontSizeToFit>
                    {s.value}
                  </Text>
                  {s.unit ? <Text style={styles.unit}>{s.unit}</Text> : null}
                </View>
                <Text style={styles.label} numberOfLines={1}>
                  {s.label}
                </Text>
              </View>
            ))}
          </View>
          {route && route.length > 1 ? (
            <View style={styles.route} testID="post-route">
              <RouteLine route={route} size={ROUTE_SIZE - spacing.sm * 2} />
            </View>
          ) : null}
        </View>
      </View>
    </FontCap>
  );
}

const shadow = { textShadowColor: 'rgba(0,0,0,0.5)', textShadowRadius: 6, textShadowOffset: { width: 0, height: 1 } };

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingTop: spacing.xxxl,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
    gap: spacing.sm,
  },
  record: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    maxWidth: '100%',
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.scrim,
  },
  recordText: { color: colors.record, fontSize: 12, lineHeight: 15, fontWeight: '800', flexShrink: 1 },
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.md },
  stats: { flex: 1, flexDirection: 'row', gap: spacing.md },
  stat: { flexShrink: 1, minWidth: 0 },
  valueRow: { flexDirection: 'row', alignItems: 'baseline', gap: 3 },
  value: { color: colors.text, fontSize: 22, lineHeight: 26, fontWeight: '900', letterSpacing: -0.5, ...shadow },
  unit: { color: colors.text, fontSize: 11, lineHeight: 14, fontWeight: '700', opacity: 0.85, ...shadow },
  label: { color: 'rgba(255,255,255,0.7)', fontSize: 11, lineHeight: 14, fontWeight: '600', ...shadow },
  route: {
    width: ROUTE_SIZE,
    height: ROUTE_SIZE,
    padding: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.scrim,
  },
});
