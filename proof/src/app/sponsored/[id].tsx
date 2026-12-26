import Ionicons from '@expo/vector-icons/Ionicons';
import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { Leaderboard } from '@/components/ChallengeParts';
import { EmptyState } from '@/components/EmptyState';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Sheet, SheetAction } from '@/components/Sheet';
import { ProgressBar, SponsorMark } from '@/components/SponsoredParts';
import { Text } from '@/components/Text';
import { dataStore } from '@/data';
import { DataStoreError } from '@/data/DataStore';
import { useFocusData } from '@/hooks/useFocusData';
import { useNow } from '@/hooks/useNow';
import { t } from '@/i18n';
import { errorText } from '@/lib/errors';
import { formatChallengeValue } from '@/lib/challenge';
import { formatWeekRange } from '@/lib/format';
import { sponsoredGoalLabel, sponsoredRemaining, sponsoredTimeLabel } from '@/lib/sponsored';
import { colors, radius, spacing, type } from '@/theme';
import { sponsoredPhase, sponsoredProgress } from '@/verification/sponsored';
import { berlinDate } from '@/verification/time';

/** A sponsored challenge: goal, my progress, friends, and the reward code once reached. */
export default function SponsoredScreen() {
  const router = useRouter();
  const S = t.sponsored;
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: view, loading, refresh } = useFocusData(() => dataStore.getSponsoredChallenge(id));
  const today = berlinDate(new Date(useNow(true, 60_000)));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [code, setCode] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const act = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
      await refresh();
    } catch (e) {
      setError(e instanceof DataStoreError && e.code === 'goalNotReached' ? S.goalNotReached : errorText(e));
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
        <EmptyState icon="gift-outline" title={S.goneTitle} text={S.goneText} />
      </Screen>
    );
  }

  const { challenge } = view;
  const phase = sponsoredPhase(challenge, today);
  const value = view.myValue ?? 0;
  const reached = view.joined && value >= challenge.goal;
  const mine = formatChallengeValue(challenge.metric, value);
  const remaining = sponsoredRemaining(challenge, value);

  const fetchCode = () =>
    act(async () => {
      setCode(await dataStore.claimSponsoredReward(challenge.id));
    });
  const copy = async () => {
    if (!code) return;
    try {
      await Clipboard.setStringAsync(code);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  let footer = null;
  if (!view.joined && phase !== 'ended') {
    footer = (
      <Button
        label={S.join}
        loading={busy}
        onPress={() => act(() => dataStore.joinSponsoredChallenge(challenge.id))}
        testID="sponsored-join"
      />
    );
  } else if (view.joined && !reached && phase !== 'ended') {
    footer = <Button label={S.leave} variant="ghost" onPress={() => setConfirm(true)} testID="sponsored-leave" />;
  }

  return (
    <Screen scroll footer={footer}>
      <ScreenHeader back title={S.label} />

      <View style={styles.hero}>
        <SponsorMark name={challenge.sponsorName} color={challenge.sponsorColor} size={64} />
        <Text style={[type.caption, styles.muted]}>{challenge.sponsorName}</Text>
        <Text style={[type.title, styles.text, styles.center]}>{challenge.name}</Text>
        {challenge.description ? (
          <Text style={[type.body, styles.muted, styles.center]}>{challenge.description}</Text>
        ) : null}
      </View>

      <View style={styles.facts}>
        <Fact label={S.goal} value={sponsoredGoalLabel(challenge, true)} />
        <Fact
          label={formatWeekRange(challenge.startsOn, challenge.endsOn)}
          value={sponsoredTimeLabel(challenge, today)}
        />
        <Fact label={S.participantsLabel} value={String(view.participants)} />
      </View>

      {view.joined ? (
        <View style={styles.card} testID="sponsored-progress">
          <Text style={[type.section, styles.text]}>{S.progress}</Text>
          <View style={styles.valueRow}>
            <Text style={[type.number, reached ? styles.accent : styles.text]}>{mine.value}</Text>
            <Text style={[type.bodyBold, styles.muted]}>
              {challenge.metric === 'days'
                ? `/ ${challenge.goal} ${t.challenges.unit.days(challenge.goal)}`
                : `${mine.unit} / ${sponsoredGoalLabel({ ...challenge, sport: null })}`}
            </Text>
          </View>
          <ProgressBar share={sponsoredProgress(value, challenge.goal)} done={reached} />
          <View style={styles.row}>
            <Text style={[type.caption, reached ? styles.accent : styles.text]}>
              {reached ? `✓ ${S.reached}` : remaining}
            </Text>
            {view.myRank !== null ? (
              <Text style={[type.caption, styles.muted]}>{S.rank(view.myRank, view.participants)}</Text>
            ) : null}
          </View>
        </View>
      ) : null}

      <View style={styles.card}>
        <View style={styles.row}>
          <Ionicons name="gift-outline" size={22} color={reached ? colors.accent : colors.text} />
          <Text style={[type.section, styles.text, styles.grow]}>{S.reward}</Text>
          {!reached ? <Ionicons name="lock-closed" size={18} color={colors.textMuted} /> : null}
        </View>
        <Text style={[type.bodyBold, styles.text]}>{challenge.reward}</Text>
        {challenge.rewardTerms ? <Text style={[type.caption, styles.muted]}>{challenge.rewardTerms}</Text> : null}
        {code ? (
          <View style={styles.code} testID="sponsored-code">
            <Text style={[type.caption, styles.muted]}>{S.code}</Text>
            <Text style={[type.numberSm, styles.text]} selectable>
              {code}
            </Text>
            <Pressable
              onPress={() => void copy()}
              accessibilityRole="button"
              style={({ pressed }) => [styles.copy, pressed && styles.pressed]}
              testID="sponsored-copy"
            >
              <Ionicons name={copied ? 'checkmark' : 'copy-outline'} size={16} color={colors.onPrimary} />
              <Text style={[type.caption, styles.copyText]}>{copied ? S.copied : S.copy}</Text>
            </Pressable>
          </View>
        ) : reached ? (
          <Button label={S.getCode} loading={busy} onPress={() => void fetchCode()} testID="sponsored-claim" />
        ) : (
          <Text style={[type.caption, styles.muted]}>
            {phase === 'ended' && !view.joined ? S.ended : view.joined ? S.locked : S.lockedJoin}
          </Text>
        )}
      </View>

      {view.joined && view.friends.length > 0 ? (
        <View style={styles.section}>
          <Text style={[type.section, styles.text]}>{S.friends}</Text>
          <Leaderboard
            metric={challenge.metric}
            rows={view.friends}
            onPressRow={(row) => router.push({ pathname: '/user/[id]', params: { id: row.userId } })}
          />
          <Text style={[type.caption, styles.muted]}>{S.friendsHint}</Text>
        </View>
      ) : null}

      <Text style={[type.caption, styles.muted, styles.rule]}>{S.rule}</Text>
      {error ? <Text style={[type.caption, styles.error]}>{error}</Text> : null}

      <Sheet
        visible={confirm}
        onClose={() => setConfirm(false)}
        title={S.leaveConfirmTitle}
        message={S.leaveConfirmText}
      >
        <SheetAction
          label={S.leave}
          icon="exit-outline"
          destructive
          disabled={busy}
          onPress={() => act(() => dataStore.leaveSponsoredChallenge(challenge.id))}
        />
        <SheetAction label={t.common.cancel} onPress={() => setConfirm(false)} />
      </Sheet>
    </Screen>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.fact}>
      <Text style={[type.bodyBold, styles.text, styles.center]} numberOfLines={2}>
        {value}
      </Text>
      <Text style={[type.caption, styles.muted, styles.center]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: spacing.sm, marginTop: spacing.md },
  center: { textAlign: 'center' },
  facts: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xl },
  fact: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
    gap: 2,
    justifyContent: 'center',
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.sm,
    marginTop: spacing.lg,
  },
  valueRow: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  code: {
    marginTop: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.accent,
    padding: spacing.md,
    alignItems: 'center',
    gap: spacing.xs,
  },
  copy: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    marginTop: spacing.xs,
  },
  copyText: { color: colors.onPrimary },
  section: { marginTop: spacing.xl, gap: spacing.md },
  rule: { marginTop: spacing.xl },
  grow: { flex: 1 },
  text: { color: colors.text },
  muted: { color: colors.textMuted },
  accent: { color: colors.accent },
  error: { color: colors.danger, marginTop: spacing.md },
  pressed: { opacity: 0.7 },
});
