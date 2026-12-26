import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { ProofBadge } from '@/components/ProofBadge';
import { ProofPhoto } from '@/components/ProofPhoto';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { StatCard } from '@/components/StatCard';
import { Text } from '@/components/Text';
import { VisibilityPicker } from '@/components/VisibilityPicker';
import { dataStore, DataStoreError } from '@/data';
import type { Activity, LatLng, PostVisibility } from '@/data/types';
import { usePostDraft } from '@/hooks/postDraft';
import { useNow } from '@/hooks/useNow';
import { syncRemindersNow } from '@/hooks/useReminderSync';
import { t } from '@/i18n';
import { formatClock } from '@/lib/format';
import { postErrorText } from '@/lib/postErrors';
import { colors, spacing, type } from '@/theme';
import { postDeadline } from '@/verification/post';

interface Loaded {
  activityId: string;
  activity: Activity | null;
  route: LatLng[] | null;
  defaultVisibility: PostVisibility;
  /** Before this post: the done screen shows badges earned in between. */
  streakBest: number;
}

/** Double photo + stats + trimmed route + badge, who sees it, then "Posten". */
export default function PreviewScreen() {
  const router = useRouter();
  const P = t.postFlow;
  const { draft, setDraft } = usePostDraft();
  const activityId = draft?.activityId ?? null;
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState<{ text: string; final: boolean } | null>(null);
  // Null until the user picks: then the default from the settings applies.
  const [chosen, setChosen] = useState<PostVisibility | null>(null);

  useEffect(() => {
    if (!activityId) return;
    let cancelled = false;
    void Promise.all([
      dataStore.getActivity(activityId),
      dataStore.getPublicRoute(activityId),
      dataStore.getMyProfile(),
    ]).then(([activity, route, me]) => {
      if (!cancelled) {
        setLoaded({
          activityId,
          activity,
          route,
          defaultVisibility: me?.defaultPostVisibility ?? 'friends',
          streakBest: me?.streakBest ?? 0,
        });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [activityId]);

  const data = loaded && loaded.activityId === activityId ? loaded : null;
  const activity = data?.activity ?? null;
  const deadline = activity?.verifiedAt ? postDeadline(Date.parse(activity.verifiedAt)) : null;
  const now = useNow(deadline !== null, 15_000);
  const expired = deadline !== null && now > deadline;
  const visibility = chosen ?? data?.defaultVisibility ?? 'friends';

  const retake = () => {
    if (!activityId) return;
    router.replace({ pathname: '/post/camera', params: { activityId } });
  };

  const post = async () => {
    if (!draft) return;
    setPosting(true);
    setError(null);
    try {
      const item = await dataStore.createPost({
        activityId: draft.activityId,
        photoBackUri: draft.back,
        photoFrontUri: draft.front,
        visibility,
      });
      setDraft(null);
      syncRemindersNow();
      // Streak, badges and records first; from there to the feed or a story.
      router.replace({
        pathname: '/post/done',
        params: { postId: item.post.id, bestBefore: String(data?.streakBest ?? 0) },
      });
    } catch (e) {
      // A refusal stays a refusal; no session or no network can work on the next try.
      const final = e instanceof DataStoreError && e.code !== 'notSignedIn' && e.code !== 'offline';
      setError({ text: postErrorText(e), final });
      setPosting(false);
    }
  };

  if (!draft) {
    return (
      <Screen footer={<Button label={t.common.back} variant="secondary" onPress={() => router.back()} />}>
        <ScreenHeader back title={P.title} />
        <Text style={[type.body, styles.muted]}>{P.errors.generic}</Text>
      </Screen>
    );
  }

  const blocked = expired || error?.final === true;
  const footer = (
    <>
      <Button label={P.post} onPress={() => void post()} loading={posting} disabled={blocked || !activity} />
      <Button label={P.retake} variant="ghost" onPress={retake} disabled={posting} />
    </>
  );

  return (
    <Screen scroll footer={footer}>
      <ScreenHeader back title={P.title} />
      <View style={styles.block}>
        <ProofPhoto back={draft.back} front={draft.front}>
          {activity ? (
            <View style={styles.badge}>
              <ProofBadge />
            </View>
          ) : null}
        </ProofPhoto>
        {!data ? (
          <ActivityIndicator color={colors.text} />
        ) : activity ? (
          <>
            <StatCard activity={activity} showBadge={false} route={data.route} />
            {data.route ? (
              <Text style={[type.caption, styles.dim]}>{P.routeNote}</Text>
            ) : activity.source === 'gps' ? (
              <Text style={[type.caption, styles.dim]}>{P.noMap}</Text>
            ) : null}
            <View style={styles.visibility}>
              <Text style={[type.section, { color: colors.text }]}>{t.visibility.title}</Text>
              <VisibilityPicker value={visibility} onChange={setChosen} disabled={posting} />
            </View>
            {deadline !== null ? (
              <Text style={[type.body, expired ? styles.error : styles.muted]}>
                {expired ? P.errors.postWindowClosed : P.deadline(formatClock(new Date(deadline)))}
              </Text>
            ) : null}
          </>
        ) : (
          <Text style={[type.body, styles.error]}>{P.errors.notFound}</Text>
        )}
        {error ? <Text style={[type.bodyBold, styles.error]}>{error.text}</Text> : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  block: { gap: spacing.lg, paddingBottom: spacing.lg },
  visibility: { gap: spacing.sm, marginTop: spacing.xs },
  badge: { position: 'absolute', top: spacing.md, right: spacing.md },
  muted: { color: colors.textMuted },
  dim: { color: colors.textDim },
  error: { color: colors.danger },
});
