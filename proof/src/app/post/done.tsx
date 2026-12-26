import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { BigNumber } from '@/components/BigNumber';
import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { Badge } from '@/components/StreakBadges';
import { Text } from '@/components/Text';
import { dataStore } from '@/data';
import { useFocusData } from '@/hooks/useFocusData';
import { t } from '@/i18n';
import { newMilestones } from '@/lib/badges';
import { recordLabels } from '@/lib/records';
import { colors, radius, spacing, type } from '@/theme';
import { effectiveStreak } from '@/verification/streak';
import { berlinDate } from '@/verification/time';

async function loadDone(postId: string) {
  const [item, me] = await Promise.all([dataStore.getPost(postId), dataStore.getMyProfile()]);
  return { item, me };
}

/** Right after posting: the streak, a badge just earned, new personal bests, then share or back to the feed. */
export default function PostDoneScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ postId: string; bestBefore?: string }>();
  const postId = String(params.postId);
  const { data } = useFocusData(() => loadDone(postId));
  const toFeed = () => router.dismissTo('/');
  // Via the feed: back from the story then lands there, not on the activity result.
  const toStory = () => {
    router.dismissTo('/');
    router.push({ pathname: '/share/[postId]', params: { postId } });
  };

  const me = data?.me;
  const streak = me ? effectiveStreak(me.streakCurrent, me.lastProofDate, berlinDate(new Date())) : 0;
  const bestBefore = Number(params.bestBefore);
  const badges = me && Number.isFinite(bestBefore) ? newMilestones(bestBefore, me.streakBest) : [];
  const records = data?.item?.post.records ?? [];

  return (
    <Screen
      footer={
        <View style={styles.footer}>
          {data?.item ? (
            <Button
              label={t.done.share}
              onPress={toStory}
              variant="secondary"
              testID="done-share"
            />
          ) : null}
          <Button label={t.done.toFeed} onPress={toFeed} testID="done-feed" />
        </View>
      }
    >
      <View style={styles.center}>
        <View style={styles.check}>
          <Ionicons name="checkmark" size={44} color={colors.accentText} />
        </View>
        <Text style={[type.title, styles.text]}>{t.done.title}</Text>
        {me ? (
          <View style={styles.streak}>
            <View style={styles.streakRow}>
              <Ionicons name="flame" size={44} color={colors.accent} />
              <BigNumber value={streak} size="hero" />
            </View>
            <Text style={[type.label, styles.muted]}>{t.done.streak(streak)}</Text>
          </View>
        ) : null}

        {badges.length > 0 ? (
          <View style={styles.box} testID="done-badge">
            <Text style={[type.label, styles.accent]}>{t.done.newBadge}</Text>
            <View style={styles.badgeRow}>
              {badges.map((days) => (
                <View key={days} style={styles.badge}>
                  <Badge days={days} earned />
                </View>
              ))}
            </View>
            <Text style={[type.bodyBold, styles.text]}>{t.badges.name(badges[badges.length - 1]!)}</Text>
          </View>
        ) : null}

        {records.length > 0 ? (
          <View style={[styles.box, styles.recordBox]} testID="done-record">
            <Ionicons name="trophy" size={22} color={colors.record} />
            <Text style={[type.bodyBold, styles.record]}>{t.records.newRecord(recordLabels(records))}</Text>
          </View>
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.lg, paddingVertical: spacing.xl },
  check: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { color: colors.text, textAlign: 'center' },
  muted: { color: colors.textMuted },
  accent: { color: colors.accent },
  streak: { alignItems: 'center', gap: spacing.xs },
  streakRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  box: {
    alignSelf: 'stretch',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
  },
  badgeRow: { flexDirection: 'row', justifyContent: 'center', gap: spacing.sm },
  badge: { width: 72 },
  recordBox: { flexDirection: 'row', justifyContent: 'center' },
  record: { color: colors.record, flexShrink: 1 },
  footer: { gap: spacing.sm },
});
