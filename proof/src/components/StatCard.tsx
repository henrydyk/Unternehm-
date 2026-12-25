import { StyleSheet, Text, View } from 'react-native';

import type { Activity, LatLng } from '@/data/types';
import { t } from '@/i18n';
import { formatDuration, formatKm, formatPace, formatSpeedKmh } from '@/lib/format';
import { colors, radius, spacing, sportColors, type } from '@/theme';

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
  if (activity.sport === 'run' || activity.sport === 'ride') {
    const distanceM = activity.distanceM ?? 0;
    // Runners think in min/km, cyclists in km/h.
    const speed: Stat =
      activity.sport === 'run'
        ? { value: formatPace(activity.avgPaceSPerKm), unit: t.units.perKm, label: t.post.pace }
        : { value: formatSpeedKmh(distanceM, activity.durationS), unit: t.units.kmh, label: t.post.pace };
    return [{ value: formatKm(distanceM), unit: t.units.km, label: t.post.distance }, duration, speed];
  }
  if (activity.sport === 'gym' && activity.avgHeartRateBpm) {
    return [duration, { value: String(activity.avgHeartRateBpm), unit: 'bpm', label: t.post.avgHeartRate }];
  }
  return [duration];
}

interface StatCardProps {
  activity: Activity;
  /** "Verifiziert" (hidden for rejected activities, or when the photo shows it). */
  showBadge?: boolean;
  /** The trimmed public route, drawn inside the card. */
  route?: LatLng[] | null;
}

/** Sport + big stats, optionally the badge and the trimmed route. */
export function StatCard({ activity, showBadge = true, route }: StatCardProps) {
  const stats = statsFor(activity);
  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={styles.sport}>
          <SportIcon sport={activity.sport} size={18} />
          <Text style={[type.label, { color: sportColors[activity.sport] }]}>{t.sports[activity.sport]}</Text>
        </View>
        {showBadge ? <ProofBadge /> : null}
      </View>
      <View style={styles.stats}>
        {stats.map((s) => (
          <View key={s.label} style={styles.stat}>
            <BigNumber value={s.value} unit={s.unit} label={s.label} size="numberSm" />
          </View>
        ))}
      </View>
      {route ? <RouteMap route={route} sport={activity.sport} height={150} style={styles.map} /> : null}
    </View>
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
  stats: { flexDirection: 'row', gap: spacing.lg },
  stat: { flex: 1 },
  map: { backgroundColor: colors.surfaceAlt, borderRadius: radius.md, marginTop: spacing.xs },
});
