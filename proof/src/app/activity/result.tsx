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
import { useNow } from '@/hooks/useNow';
import { t } from '@/i18n';
import { showDevTools } from '@/lib/devTools';
import { formatClock } from '@/lib/format';
import { colors, spacing, type } from '@/theme';
import { postDeadline } from '@/verification/post';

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
  const [loaded, setLoaded] = useState<{ id: string; activity: Activity | null; posted: boolean } | null>(null);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    void Promise.all([dataStore.getActivity(id), dataStore.getPostOfActivity(id)]).then(([activity, post]) => {
      if (!cancelled) setLoaded({ id, activity, posted: post !== null });
    });
    return () => {
      cancelled = true;
    };
  }, [id]);

  // undefined = still loading, null = not found
  const activity = !id ? null : loaded?.id === id ? loaded.activity : undefined;
  const posted = loaded !== null && loaded.id === id && loaded.posted;
  const deadline = activity?.verifiedAt ? postDeadline(Date.parse(activity.verifiedAt)) : null;
  const now = useNow(deadline !== null && !posted, 15_000);
  const canPost = activity?.status === 'verified' && !posted && deadline !== null && now <= deadline;

  const done = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  const footer =
    activity?.status === 'verified' ? (
      <>
        {posted ? (
          <Button label={R.toFeed} onPress={() => router.dismissTo('/')} />
        ) : (
          <Button
            label={R.postProof}
            disabled={!canPost}
            onPress={() => router.push({ pathname: '/post/camera', params: { activityId: activity.id } })}
          />
        )}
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
        <ActivityIndicator color={colors.text} />
      ) : activity === null ? (
        <View style={styles.block}>
          <Text style={[type.title, styles.text]}>{id ? R.notFound : R.empty}</Text>
          {id ? null : <Text style={[type.body, styles.muted]}>{R.emptyHint}</Text>}
        </View>
      ) : activity.status === 'verified' ? (
        <Verified activity={activity} deadline={deadline} posted={posted} expired={!posted && !canPost} />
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

interface VerifiedProps {
  activity: Activity;
  deadline: number | null;
  posted: boolean;
  expired: boolean;
}

function Verified({ activity, deadline, posted, expired }: VerifiedProps) {
  const R = t.activity.result;
  const until = deadline !== null ? formatClock(new Date(deadline)) : '';
  const note = posted ? R.posted : expired ? R.postClosed(until) : R.postUntil(until);
  return (
    <View style={styles.block}>
      <View style={[styles.icon, { backgroundColor: colors.accent }]}>
        <Ionicons name="checkmark" size={64} color={colors.accentText} />
      </View>
      <Text style={[type.title, styles.text]} accessibilityRole="header">
        {R.verified}
      </Text>
      <StatCard activity={activity} />
      <Text style={[type.body, expired ? styles.muted : styles.text]}>{note}</Text>
      {dataStore.backend === 'local' ? <Text style={[type.caption, styles.dim]}>{R.serverNote}</Text> : null}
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
      <Text style={[type.section, { color: colors.text }]}>{R.reasonsTitle}</Text>
      <ReasonList reasons={activity.rejectReasons} />
      <StatCard activity={activity} showBadge={false} />
      {dataStore.backend === 'local' ? <Text style={[type.caption, styles.dim]}>{R.serverNote}</Text> : null}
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
