import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, View } from 'react-native';

import { FONT_SCALE, FontCap, Text } from '@/components/Text';
import type { Activity, LatLng, RecordKind } from '@/data/types';
import { t } from '@/i18n';
import { formatDuration, formatKm, formatMeters, formatPace, formatPacePer100m, formatSpeedKmh } from '@/lib/format';
import { recordLabels } from '@/lib/records';
import { colors, radius, spacing, type } from '@/theme';

import { BigNumber } from './BigNumber';
import { ProofBadge } from './ProofBadge';
import { RouteMap } from './RouteMap';
import { SportIcon } from './SportIcon';

interface Stat {
  value: string;
  unit?: string;
  label: string;
}

export function statsFor(activity: Activity): Stat[] {
  const duration: Stat = { value: formatDuration(activity.durationS), label: t.post.duration };
  const heartRate: Stat[] = activity.avgHeartRateBpm
    ? [{ value: String(activity.avgHeartRateBpm), unit: t.units.bpm, label: t.post.avgHeartRate }]
    : [];
  if (activity.sport === 'run' || activity.sport === 'ride' || activity.sport === 'hike') {
    const distanceM = activity.distanceM ?? 0;
    // Runners think in min/km, cyclists and hikers in km/h.
    const speed: Stat =
      activity.sport === 'run'
        ? { value: formatPace(activity.avgPaceSPerKm), unit: t.units.perKm, label: t.post.pace }
        : { value: formatSpeedKmh(distanceM, activity.durationS), unit: t.units.kmh, label: t.post.pace };
    return [{ value: formatKm(distanceM), unit: t.units.km, label: t.post.distance }, duration, speed];
  }
  if (activity.sport === 'swim' && activity.distanceM) {
    // Swimmers count meters and think in time per 100 m.
    return [
      { value: formatMeters(activity.distanceM), unit: t.units.m, label: t.post.distance },
      duration,
      { value: formatPacePer100m(activity.distanceM, activity.durationS), unit: t.units.per100m, label: t.post.pace },
    ];
  }
  if (activity.sport === 'gym' || activity.sport === 'swim') return [duration, ...heartRate];
  return [duration];
}

interface StatCardProps {
  activity: Activity;
  /** "Verifiziert" (hidden for rejected activities, or when the photo shows it). */
  showBadge?: boolean;
  /** The trimmed public route, drawn inside the card. */
  route?: LatLng[] | null;
  /** Personal bests this proof set. */
  records?: readonly RecordKind[];
}

/** Sport + big stats, optionally the badge and the trimmed route. */
export function StatCard({ activity, showBadge = true, route, records = [] }: StatCardProps) {
  const stats = statsFor(activity);
  return (
    <FontCap max={FONT_SCALE.tight}>
      <View style={styles.card}>
        <View style={styles.header}>
          <View style={styles.sport}>
            <SportIcon sport={activity.sport} size={18} />
            <Text style={[type.bodyBold, styles.sportName]}>{t.sports[activity.sport]}</Text>
          </View>
          {showBadge ? <ProofBadge /> : null}
        </View>
        {records.length > 0 ? (
          <View style={styles.record} testID="post-record">
            <Ionicons name="trophy" size={14} color={colors.record} />
            <Text style={[type.caption, styles.recordText]}>{t.records.newRecord(recordLabels(records))}</Text>
          </View>
        ) : null}
        <View style={styles.stats}>
          {stats.map((s) => (
            <View key={s.label} style={styles.stat}>
              <BigNumber value={s.value} unit={s.unit} label={s.label} size="numberSm" />
            </View>
          ))}
        </View>
        {route ? <RouteMap route={route} sport={activity.sport} height={150} style={styles.map} /> : null}
      </View>
    </FontCap>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.md,
  },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sport: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  sportName: { color: colors.text },
  record: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255,200,61,0.14)',
  },
  recordText: { color: colors.record, flexShrink: 1 },
  stats: { flexDirection: 'row', gap: spacing.lg },
  stat: { flex: 1 },
  map: { backgroundColor: colors.surfaceAlt, borderRadius: radius.md, marginTop: spacing.xs },
});
