import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { Leaderboard, MetricIcon } from '@/components/ChallengeParts';
import { EmptyState } from '@/components/EmptyState';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Sheet, SheetAction } from '@/components/Sheet';
import { Text } from '@/components/Text';
import { dataStore } from '@/data';
import { useFocusData } from '@/hooks/useFocusData';
import { useNow } from '@/hooks/useNow';
import { t } from '@/i18n';
import { errorText } from '@/lib/errors';
import { challengeTimeLabel } from '@/lib/challenge';
import { formatWeekRange } from '@/lib/format';
import { colors, radius, spacing, type } from '@/theme';
import { berlinDate } from '@/verification/time';

/** One challenge: what counts, the week, the leaderboard; join, leave or delete. */
export default function ChallengeScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: view, loading, refresh } = useFocusData(() => dataStore.getChallenge(id));
  const today = berlinDate(new Date(useNow(true, 60_000)));
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<unknown>(null);
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/challenges'));

  const act = async (action: () => Promise<void>, after: () => void | Promise<void>) => {
    setBusy(true);
    setFailed(null);
    try {
      await action();
      await after();
    } catch (e) {
      setFailed(e);
    } finally {
      setBusy(false);
      setConfirm(false);
    }
  };

  if (loading) return <Screen>{null}</Screen>;
  if (!view) {
    return (
      <Screen>
        <ScreenHeader back />
        <EmptyState icon="trophy-outline" title={t.challenges.goneTitle} text={t.challenges.goneText} />
      </Screen>
    );
  }

  const { challenge } = view;
  const invited = view.membership === 'invited';

  const footer = invited ? (
    <>
      <Button
        label={t.challenges.accept}
        loading={busy}
        onPress={() => act(() => dataStore.joinChallenge(challenge.id), refresh)}
        testID="challenge-join"
      />
      <Button
        label={t.challenges.decline}
        variant="ghost"
        disabled={busy}
        onPress={() => act(() => dataStore.leaveChallenge(challenge.id), leave)}
      />
    </>
  ) : (
    <Button
      label={view.isCreator ? t.challenges.delete : t.challenges.leave}
      variant="ghost"
      onPress={() => setConfirm(true)}
      testID="challenge-end"
    />
  );

  return (
    <Screen scroll footer={footer}>
      <ScreenHeader back title={challenge.name} />

      <View style={styles.info}>
        <MetricIcon metric={challenge.metric} size={56} />
        <View style={styles.grow}>
          <Text style={[type.heading, styles.accent]}>
            {challengeTimeLabel(challenge.weekStart, challenge.weekEnd, today)}
          </Text>
          <Text style={[type.caption, styles.muted]}>
            {t.challenges.metric[challenge.metric]} · {formatWeekRange(challenge.weekStart, challenge.weekEnd)}
          </Text>
          {view.creatorUsername ? (
            <Text style={[type.caption, styles.muted]}>{t.challenges.by(view.creatorUsername)}</Text>
          ) : null}
        </View>
      </View>
      <Text style={[type.body, styles.text, styles.hint]}>{t.challenges.metricHint[challenge.metric]}</Text>

      {invited ? (
        <View style={styles.card}>
          <Text style={[type.heading, styles.text]}>{t.challenges.invitedTitle}</Text>
          <Text style={[type.body, styles.muted]}>{t.challenges.invitedText}</Text>
        </View>
      ) : (
        <View style={styles.section}>
          <Text style={[type.section, { color: colors.text }]}>{t.challenges.leaderboard}</Text>
          <Leaderboard
            metric={challenge.metric}
            rows={view.leaderboard}
            onPressRow={(row) => router.push({ pathname: '/user/[id]', params: { id: row.userId } })}
          />
          {view.invitedCount > 0 ? (
            <Text style={[type.caption, styles.muted]}>{t.challenges.invitedOpen(view.invitedCount)}</Text>
          ) : null}
        </View>
      )}

      <Text style={[type.caption, styles.muted, styles.rule]}>{t.challenges.rule}</Text>
      {failed ? <Text style={[type.caption, styles.error]}>{errorText(failed, t.common.error)}</Text> : null}

      <Sheet
        visible={confirm}
        onClose={() => setConfirm(false)}
        title={view.isCreator ? t.challenges.deleteConfirmTitle : t.challenges.leaveConfirmTitle}
        message={view.isCreator ? t.challenges.deleteConfirmText : t.challenges.leaveConfirmText}
      >
        <SheetAction
          label={view.isCreator ? t.challenges.delete : t.challenges.leave}
          icon={view.isCreator ? 'trash-outline' : 'exit-outline'}
          destructive
          disabled={busy}
          onPress={() =>
            act(
              () => (view.isCreator ? dataStore.deleteChallenge(challenge.id) : dataStore.leaveChallenge(challenge.id)),
              leave,
            )
          }
        />
        <SheetAction label={t.common.cancel} onPress={() => setConfirm(false)} />
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  info: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg, marginTop: spacing.sm },
  hint: { marginTop: spacing.lg },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.sm,
    marginTop: spacing.xl,
  },
  section: { marginTop: spacing.xl, gap: spacing.md },
  rule: { marginTop: spacing.xl },
  grow: { flex: 1, gap: 2 },
  text: { color: colors.text },
  muted: { color: colors.textMuted },
  accent: { color: colors.text },
  error: { color: colors.danger, marginTop: spacing.md },
});
