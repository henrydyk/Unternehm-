import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, View } from 'react-native';

import { FONT_SCALE, FontCap, Text } from '@/components/Text';
import type { PersonalBestEntry, RecordKind, Sport } from '@/data/types';
import { t } from '@/i18n';
import { formatDayMonth } from '@/lib/format';
import { formatRecordValue } from '@/lib/records';
import { colors, radius, spacing, type } from '@/theme';
import { berlinDate } from '@/verification/time';

import { SportIcon } from './SportIcon';

const SPORT_OF: Record<RecordKind, Sport> = {
  longest_run: 'run',
  fastest_run: 'run',
  longest_ride: 'ride',
  fastest_ride: 'ride',
  longest_hike: 'hike',
  longest_swim: 'swim',
  longest_gym: 'gym',
  longest_team: 'team',
  longest_climb: 'climb',
};

/** One row per personal best: sport, what, the value and when. Hidden without proofs. */
export function PersonalBests({ bests }: { bests: PersonalBestEntry[] }) {
  if (bests.length === 0) return null;
  return (
    <FontCap max={FONT_SCALE.tight}>
      <View style={styles.root} testID="personal-bests">
        <View style={styles.titleRow}>
          <Ionicons name="trophy" size={14} color={colors.record} />
          <Text style={[type.section, styles.text]}>{t.records.title}</Text>
        </View>
        <View style={styles.card}>
          {bests.map((best, i) => {
            const sport = SPORT_OF[best.kind];
            const value = formatRecordValue(best.kind, best.value);
            return (
              <View key={best.kind} style={[styles.row, i > 0 && styles.divider]}>
                <View style={styles.icon}>
                  <SportIcon sport={sport} size={16} />
                </View>
                <View style={styles.grow}>
                  <Text style={[type.bodyBold, styles.text]}>{t.records.kinds[best.kind]}</Text>
                  <Text style={[type.caption, styles.dim]}>{formatDayMonth(berlinDate(new Date(best.createdAt)))}</Text>
                </View>
                <Text style={[type.heading, styles.text]}>
                  {value.value}
                  {value.unit ? <Text style={[type.caption, styles.muted]}>{` ${value.unit}`}</Text> : null}
                </Text>
              </View>
            );
          })}
        </View>
      </View>
    </FontCap>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.sm, marginBottom: spacing.xl },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  muted: { color: colors.textMuted },
  dim: { color: colors.textDim },
  text: { color: colors.text },
  grow: { flex: 1 },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, paddingHorizontal: spacing.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  icon: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
});
