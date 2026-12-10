import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { DevPlayback } from '@/components/DevPlayback';
import { ReasonList } from '@/components/ReasonList';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { StatCard } from '@/components/StatCard';
import { dataStore } from '@/data';
import type { Activity, Sport } from '@/data/types';
import { t } from '@/i18n';
import { showDevTools } from '@/lib/devTools';
import { formatClock } from '@/lib/format';
import { colors, spacing, type } from '@/theme';
import { RULES } from '@/verification/rules';

const START_SCREEN: Record<Sport, Href> = {
  run: { pathname: '/activity/live', params: { sport: 'run' } },
  ride: { pathname: '/activity/live', params: { sport: 'ride' } },
  gym: '/activity/gym',
  team: '/activity/checkin',
};

/** ✓ verified or ✕ rejected with reasons. Dev: play a recorded test route. */
export default function ResultScreen() {
  const router = useRouter();
  const R = t.activity.result;
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [loaded, setLoaded] = useState<{ id: string; activity: Activity | null } | null>(null);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    void dataStore.getActivity(id).then((activity) => {
      if (!cancelled) setLoaded({ id, activity });
    });
    return () => {
      cancelled = true;
    };
  }, [id]);

  // undefined = still loading, null = not found
  const activity = !id ? null : loaded?.id === id ? loaded.activity : undefined;

  const done = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  const footer =
    activity?.status === 'verified' ? (
      <>
        <Button label={R.postProof} onPress={() => undefined} disabled />
        <Button label={R.done} variant="ghost" onPress={done} />
      </>
    ) : activity?.status === 'rejected' ? (
      <>
        <Button label={R.tryAgain} onPress={() => router.replace(START_SCREEN[activity.sport])} />
        <Button label={R.done} variant="ghost" onPress={done} />
      </>
    ) : (
      <Button label={R.done} variant="secondary" onPress={done} />
    );

  return (
    <Screen scroll footer={footer}>
      <ScreenHeader back />
      {activity === undefined ? (
        <ActivityIndicator color={colors.accent} />
      ) : activity === null ? (
        <View style={styles.block}>
          <Text style={[type.title, styles.text]}>{id ? R.notFound : R.empty}</Text>
          {id ? null : <Text style={[type.body, styles.muted]}>{R.emptyHint}</Text>}
        </View>
      ) : activity.status === 'verified' ? (
        <Verified activity={activity} />
      ) : (
        <Rejected activity={activity} />
      )}

      {showDevTools ? (
        <View style={styles.dev}>
          <DevPlayback onPlayed={(played) => router.setParams({ id: played.id })} />
        </View>
      ) : null}
    </Screen>
  );
}

function Verified({ activity }: { activity: Activity }) {
  const R = t.activity.result;
  const verifiedAt = activity.verifiedAt ? new Date(activity.verifiedAt) : new Date();
  const postUntil = new Date(verifiedAt.getTime() + RULES.post.maxDelayAfterVerificationS * 1000);
  return (
    <View style={styles.block}>
      <View style={[styles.icon, { backgroundColor: colors.accent }]}>
        <Ionicons name="checkmark" size={64} color={colors.accentText} />
      </View>
      <Text style={[type.title, styles.text]} accessibilityRole="header">
        {R.verified}
      </Text>
      <StatCard activity={activity} />
      <Text style={[type.body, styles.text]}>{R.postUntil(formatClock(postUntil))}</Text>
      <Text style={[type.caption, styles.muted]}>{R.postInStep2}</Text>
      <Text style={[type.caption, styles.dim]}>{R.serverNote}</Text>
    </View>
  );
}

function Rejected({ activity }: { activity: Activity }) {
  const R = t.activity.result;
  return (
    <View style={styles.block}>
      <View style={[styles.icon, { backgroundColor: colors.danger }]}>
        <Ionicons name="close" size={64} color={colors.text} />
      </View>
      <Text style={[type.title, styles.text]} accessibilityRole="header">
        {R.rejected}
      </Text>
      <Text style={[type.label, styles.muted]}>{R.reasonsTitle}</Text>
      <ReasonList reasons={activity.rejectReasons} />
      <StatCard activity={activity} showBadge={false} />
      <Text style={[type.caption, styles.dim]}>{R.serverNote}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: spacing.lg },
  icon: {
    width: 112,
    height: 112,
    borderRadius: 56,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { color: colors.text },
  muted: { color: colors.textMuted },
  dim: { color: colors.textDim },
  dev: { marginTop: spacing.xxl },
});
