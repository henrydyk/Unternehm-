import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ChallengeCard } from '@/components/ChallengeParts';
import { SponsoredCard } from '@/components/SponsoredParts';
import { EmptyState } from '@/components/EmptyState';
import { Pill } from '@/components/Pill';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Text } from '@/components/Text';
import { dataStore } from '@/data';
import { useFocusData } from '@/hooks/useFocusData';
import { useNow } from '@/hooks/useNow';
import { t } from '@/i18n';
import { errorText } from '@/lib/errors';
import { groupChallenges } from '@/lib/challenge';
import { colors, spacing, type } from '@/theme';
import { berlinDate } from '@/verification/time';

/** Sponsored challenges on top, then my weekly ones: invitations, running and upcoming, finished. */
export default function ChallengesScreen() {
  const router = useRouter();
  const { data, loading, refresh } = useFocusData(() =>
    Promise.all([dataStore.listChallenges(), dataStore.listSponsoredChallenges()]),
  );
  const [busy, setBusy] = useState<string | null>(null);
  const [failed, setFailed] = useState<unknown>(null);
  const today = berlinDate(new Date(useNow(true, 60_000)));

  const openNew = () => router.push('/challenge/new');
  const open = (id: string) => router.push({ pathname: '/challenge/[id]', params: { id } });
  const openSponsored = (id: string) => router.push({ pathname: '/sponsored/[id]', params: { id } });

  const act = async (id: string, action: () => Promise<void>) => {
    setBusy(id);
    setFailed(null);
    try {
      await action();
      await refresh();
    } catch (e) {
      setFailed(e);
    } finally {
      setBusy(null);
    }
  };

  const header = (
    <ScreenHeader
      title={t.challenges.title}
      right={
        <Pressable
          onPress={openNew}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel={t.challenges.new}
          testID="new-challenge"
        >
          <Ionicons name="add" size={30} color={colors.text} />
        </Pressable>
      }
    />
  );

  if (loading) return <Screen bottomInset={false}>{header}</Screen>;

  const [mine, sponsored] = data ?? [[], []];
  const groups = groupChallenges(mine, today);
  const sponsoredSection =
    sponsored.length > 0 ? (
      <Section title={t.sponsored.section}>
        {sponsored.map((view) => (
          <SponsoredCard
            key={view.challenge.id}
            view={view}
            today={today}
            onPress={() => openSponsored(view.challenge.id)}
          />
        ))}
      </Section>
    ) : null;
  if (groups.invites.length + groups.active.length + groups.finished.length === 0) {
    const empty = (
      <EmptyState
        icon="trophy-outline"
        title={t.challenges.emptyTitle}
        text={t.challenges.emptyText}
        action={{ label: t.challenges.start, onPress: openNew }}
      />
    );
    return sponsoredSection ? (
      <Screen scroll bottomInset={false}>
        {header}
        {sponsoredSection}
        <View style={styles.emptyBelow}>{empty}</View>
      </Screen>
    ) : (
      <Screen bottomInset={false}>
        {header}
        {empty}
      </Screen>
    );
  }

  return (
    <Screen scroll bottomInset={false}>
      {header}
      {sponsoredSection}
      {groups.invites.length > 0 ? (
        <Section title={t.challenges.invitesTitle}>
          {groups.invites.map((view) => (
            <ChallengeCard
              key={view.challenge.id}
              view={view}
              today={today}
              onPress={() => open(view.challenge.id)}
              actions={
                <>
                  <Pill
                    label={t.challenges.accept}
                    primary
                    disabled={busy === view.challenge.id}
                    onPress={() => act(view.challenge.id, () => dataStore.joinChallenge(view.challenge.id))}
                    testID={`join-${view.challenge.name}`}
                  />
                  <Pill
                    label={t.challenges.decline}
                    disabled={busy === view.challenge.id}
                    onPress={() => act(view.challenge.id, () => dataStore.leaveChallenge(view.challenge.id))}
                  />
                </>
              }
            />
          ))}
        </Section>
      ) : null}
      {groups.active.length > 0 ? (
        <Section title={t.challenges.activeTitle}>
          {groups.active.map((view) => (
            <ChallengeCard key={view.challenge.id} view={view} today={today} onPress={() => open(view.challenge.id)} />
          ))}
        </Section>
      ) : null}
      {groups.finished.length > 0 ? (
        <Section title={t.challenges.finishedTitle}>
          {groups.finished.map((view) => (
            <ChallengeCard key={view.challenge.id} view={view} today={today} onPress={() => open(view.challenge.id)} />
          ))}
        </Section>
      ) : null}
      {failed ? <Text style={[type.caption, styles.error]}>{errorText(failed, t.common.error)}</Text> : null}
    </Screen>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={[type.section, { color: colors.text }]}>{title}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: spacing.lg, gap: spacing.md },
  emptyBelow: { marginTop: spacing.xl, minHeight: 280 },
  muted: { color: colors.textMuted },
  error: { color: colors.danger, marginTop: spacing.lg },
});
