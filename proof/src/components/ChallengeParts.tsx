import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps, ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { FONT_SCALE, FontCap, Text } from '@/components/Text';
import type { ChallengeMetric, ChallengeView, LeaderboardRow } from '@/data/types';
import { t } from '@/i18n';
import { challengeTimeLabel, formatChallengeValue } from '@/lib/challenge';
import { formatWeekRange } from '@/lib/format';
import { colors, radius, spacing, type } from '@/theme';

import { Avatar } from './Avatar';

export const METRIC_ICONS: Record<ChallengeMetric, ComponentProps<typeof Ionicons>['name']> = {
  distance: 'speedometer-outline',
  minutes: 'time-outline',
  proofs: 'checkmark-circle-outline',
  days: 'calendar-outline',
};

export function MetricIcon({ metric, size = 44 }: { metric: ChallengeMetric; size?: number }) {
  return (
    <FontCap max={FONT_SCALE.tight}>
      <View style={[styles.metricIcon, { width: size, height: size, borderRadius: size / 2 }]}>
        <Ionicons name={METRIC_ICONS[metric]} size={size * 0.5} color={colors.text} />
      </View>
    </FontCap>
  );
}

interface ChallengeCardProps {
  view: ChallengeView;
  today: string;
  onPress: () => void;
  /** Buttons below (invitations: Mitmachen / Ablehnen). */
  actions?: ReactNode;
}

/** One challenge in the list: name, what counts, week, and my place. */
export function ChallengeCard({ view, today, onPress, actions }: ChallengeCardProps) {
  const { challenge, leaderboard } = view;
  const me = leaderboard.find((r) => r.isMe);
  const started = challenge.weekStart <= today;
  const meta = `${t.challenges.metric[challenge.metric]} · ${formatWeekRange(challenge.weekStart, challenge.weekEnd)}`;
  const when = challengeTimeLabel(challenge.weekStart, challenge.weekEnd, today);
  const finished = challenge.weekEnd < today;
  const mine = me ? formatChallengeValue(challenge.metric, me.value) : null;

  return (
    <FontCap max={FONT_SCALE.tight}>
      <View style={styles.card}>
        <Pressable
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={`${challenge.name}, ${meta}, ${when}`}
          style={({ pressed }) => [styles.cardMain, pressed && styles.pressed]}
          testID={`challenge-${challenge.name}`}
        >
          <MetricIcon metric={challenge.metric} />
          <View style={styles.grow}>
            <Text style={[type.bodyBold, styles.text]} numberOfLines={1}>
              {challenge.name}
            </Text>
            <Text style={[type.caption, styles.muted]} numberOfLines={1}>
              {meta}
            </Text>
            <Text style={[type.caption, finished ? styles.muted : styles.accent]} numberOfLines={1}>
              {when}
              {view.membership === 'invited' && view.creatorUsername ? (
                <Text style={styles.muted}> · {t.challenges.by(view.creatorUsername)}</Text>
              ) : null}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={colors.textDim} />
        </Pressable>
        {me && mine && started ? (
          <View style={styles.cardScore}>
            <Text style={[type.caption, styles.text, styles.grow]}>
              {me.rank === 1 ? '🏆 ' : ''}
              {t.challenges.rank(me.rank, leaderboard.length)}
            </Text>
            <Text style={[type.numberSm, styles.text]}>{mine.value}</Text>
            <Text style={[type.caption, styles.muted]}>{mine.unit}</Text>
          </View>
        ) : null}
        {me && !started ? (
          <View style={styles.cardScore}>
            <Text style={[type.caption, styles.muted]}>{t.challenges.members(leaderboard.length)}</Text>
          </View>
        ) : null}
        {actions ? <View style={styles.actions}>{actions}</View> : null}
      </View>
    </FontCap>
  );
}

interface LeaderboardProps {
  metric: ChallengeMetric;
  rows: LeaderboardRow[];
  onPressRow?: (row: LeaderboardRow) => void;
}

/** Ranked members; my own row is highlighted. Ties share a place. */
export function Leaderboard({ metric, rows, onPressRow }: LeaderboardProps) {
  return (
    <FontCap max={FONT_SCALE.tight}>
      <View style={styles.board} testID="leaderboard">
        {rows.map((row) => {
          const v = formatChallengeValue(metric, row.value);
          return (
            <Pressable
              key={row.userId}
              onPress={onPressRow && !row.isMe ? () => onPressRow(row) : undefined}
              disabled={!onPressRow || row.isMe}
              accessibilityLabel={`${t.challenges.rank(row.rank, rows.length)}: ${row.username}, ${v.value} ${v.unit}`}
              style={({ pressed }) => [styles.row, row.isMe && styles.rowMe, pressed && styles.pressed]}
            >
              <Text style={[type.numberSm, styles.rank, row.rank === 1 && row.value > 0 && styles.first]}>
                {row.rank}
              </Text>
              <Avatar username={row.username} size={36} />
              <View style={[styles.grow, styles.nameRow]}>
                <Text style={[type.bodyBold, styles.text, styles.shrink]} numberOfLines={1}>
                  {row.username}
                </Text>
                {row.isMe ? (
                  <View style={styles.youTag}>
                    <Text style={[type.label, styles.youText]}>{t.challenges.you}</Text>
                  </View>
                ) : null}
              </View>
              <Text style={[type.numberSm, styles.text]}>{v.value}</Text>
              <Text style={[type.caption, styles.muted, styles.unit]}>{v.unit}</Text>
            </Pressable>
          );
        })}
      </View>
    </FontCap>
  );
}

const styles = StyleSheet.create({
  metricIcon: { backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center' },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, overflow: 'hidden' },
  cardMain: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.lg },
  cardScore: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: spacing.xs,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  actions: { flexDirection: 'row', gap: spacing.sm, paddingHorizontal: spacing.lg, paddingBottom: spacing.lg },
  board: { gap: spacing.xs },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 56,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  rowMe: { backgroundColor: colors.surfaceAlt, borderColor: colors.primary },
  rank: { color: colors.textMuted, width: 30, textAlign: 'center' },
  first: { color: colors.accent },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  shrink: { flexShrink: 1 },
  youTag: { backgroundColor: colors.primary, borderRadius: radius.sm, paddingHorizontal: 6, paddingVertical: 2 },
  youText: { color: colors.onPrimary },
  unit: { minWidth: 36 },
  grow: { flex: 1 },
  text: { color: colors.text },
  muted: { color: colors.textMuted },
  accent: { color: colors.text },
  pressed: { opacity: 0.7 },
});
