import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, View } from 'react-native';

import { FONT_SCALE, FontCap, Text } from '@/components/Text';
import type { SponsoredView } from '@/data/types';
import { t } from '@/i18n';
import { formatChallengeValue } from '@/lib/challenge';
import { sponsoredGoalLabel, sponsoredGoalShort, sponsoredTimeLabel, textOn } from '@/lib/sponsored';
import { colors, radius, spacing, type } from '@/theme';
import { sponsoredProgress } from '@/verification/sponsored';

/** The sponsor's initial on its colour (no logos: nothing to upload, no brand to copy). */
export function SponsorMark({ name, color, size = 44 }: { name: string; color: string; size?: number }) {
  const initial = [...name.trim()][0]?.toUpperCase() ?? '?';
  return (
    <FontCap max={FONT_SCALE.tight}>
      <View
        style={[styles.mark, { width: size, height: size, borderRadius: size / 2, backgroundColor: color }]}
        accessible={false}
      >
        <Text style={[styles.markText, { color: textOn(color), fontSize: size * 0.45, lineHeight: size * 0.55 }]}>
          {initial}
        </Text>
      </View>
    </FontCap>
  );
}

export function ProgressBar({ share, done }: { share: number; done?: boolean }) {
  return (
    <FontCap max={FONT_SCALE.tight}>
      <View
        style={styles.track}
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 0, max: 100, now: Math.round(share * 100) }}
      >
        <View style={[styles.fill, { width: `${Math.round(share * 100)}%` }, done && styles.fillDone]} />
      </View>
    </FontCap>
  );
}

/** One sponsored challenge in the Challenges tab. */
export function SponsoredCard({ view, today, onPress }: { view: SponsoredView; today: string; onPress: () => void }) {
  const { challenge } = view;
  const reached = view.myValue !== null && view.myValue >= challenge.goal;
  const mine = view.myValue !== null ? formatChallengeValue(challenge.metric, view.myValue) : null;
  return (
    <FontCap max={FONT_SCALE.tight}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${t.sponsored.label}: ${challenge.name}, ${challenge.sponsorName}`}
        style={({ pressed }) => [styles.card, pressed && styles.pressed]}
        testID={`sponsored-${challenge.name}`}
      >
        <View style={styles.top}>
          <SponsorMark name={challenge.sponsorName} color={challenge.sponsorColor} />
          <View style={styles.grow}>
            <Text style={[type.caption, styles.muted]} numberOfLines={1}>
              {challenge.sponsorName}
            </Text>
            <Text style={[type.bodyBold, styles.text]} numberOfLines={1}>
              {challenge.name}
            </Text>
            <Text style={[type.caption, styles.muted]} numberOfLines={1}>
              {sponsoredGoalLabel(challenge)} · {sponsoredTimeLabel(challenge, today)}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={colors.textDim} />
        </View>
        {mine ? (
          <View style={styles.progress}>
            <ProgressBar share={sponsoredProgress(view.myValue ?? 0, challenge.goal)} done={reached} />
            <View style={styles.progressRow}>
              <Text style={[type.caption, reached ? styles.accent : styles.text]}>
                {reached ? `✓ ${t.sponsored.reached}` : `${mine.value} ${mine.unit}`}
              </Text>
              <Text style={[type.caption, styles.muted]}>{t.sponsored.participants(view.participants)}</Text>
            </View>
          </View>
        ) : null}
        <View style={styles.reward}>
          <Ionicons name="gift-outline" size={16} color={colors.textMuted} />
          <Text style={[type.caption, styles.muted, styles.grow]} numberOfLines={1}>
            {challenge.reward}
          </Text>
          {!view.joined ? (
            <Text style={[type.caption, styles.text]}>{t.sponsored.participants(view.participants)}</Text>
          ) : null}
        </View>
      </Pressable>
    </FontCap>
  );
}

/**
 * One line in the feed and on the start screen: the sponsor's reward first,
 * then where I stand ("3 / 5 aktive Tage · Noch 4 Tage"), or how to join.
 */
export function SponsoredHighlight({
  view,
  today,
  onPress,
}: {
  view: SponsoredView;
  today: string;
  onPress: () => void;
}) {
  const { challenge } = view;
  const value = view.myValue ?? 0;
  const reached = view.joined && value >= challenge.goal;
  const status = reached
    ? `✓ ${t.sponsored.highlightCode}`
    : view.joined
      ? `${formatChallengeValue(challenge.metric, value).value} / ${sponsoredGoalShort(challenge)} · ${sponsoredTimeLabel(challenge, today)}`
      : `${sponsoredGoalLabel(challenge)} · ${t.sponsored.join}`;
  return (
    <FontCap max={FONT_SCALE.tight}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${t.sponsored.label}: ${challenge.sponsorName}, ${challenge.reward}. ${status}`}
        style={({ pressed }) => [styles.highlight, pressed && styles.pressed]}
        testID="sponsored-highlight"
      >
        <SponsorMark name={challenge.sponsorName} color={challenge.sponsorColor} size={36} />
        <View style={[styles.grow, styles.highlightText]}>
          <Text style={[type.caption, styles.muted]} numberOfLines={1}>
            {challenge.sponsorName} · {challenge.reward}
          </Text>
          <Text style={[type.bodyBold, reached ? styles.accent : styles.text]} numberOfLines={1}>
            {status}
          </Text>
          {view.joined && !reached ? <ProgressBar share={sponsoredProgress(value, challenge.goal)} /> : null}
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.textDim} />
      </Pressable>
    </FontCap>
  );
}

const styles = StyleSheet.create({
  highlight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
  },
  highlightText: { gap: 4 },
  mark: { alignItems: 'center', justifyContent: 'center' },
  markText: { fontWeight: '900' },
  track: { height: 8, borderRadius: 4, backgroundColor: colors.surfaceAlt, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 4, backgroundColor: colors.primary },
  fillDone: { backgroundColor: colors.accent },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, overflow: 'hidden' },
  top: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.lg },
  progress: { gap: spacing.sm, paddingHorizontal: spacing.lg, paddingBottom: spacing.md },
  progressRow: { flexDirection: 'row', justifyContent: 'space-between' },
  reward: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  grow: { flex: 1 },
  text: { color: colors.text },
  muted: { color: colors.textMuted },
  accent: { color: colors.accent },
  pressed: { opacity: 0.7 },
});
