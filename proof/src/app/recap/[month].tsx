import { useLocalSearchParams } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { RecapCard } from '@/components/RecapCard';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { STORY_ASPECT } from '@/components/StoryCard';
import { Text } from '@/components/Text';
import { dataStore } from '@/data';
import { useFocusData } from '@/hooks/useFocusData';
import { t } from '@/i18n';
import { monthRecap } from '@/lib/recap';
import { shareStory, STORY_SHARE_AVAILABLE } from '@/services/storyShare';
import { colors, spacing, type } from '@/theme';

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

async function loadRecap(month: string) {
  const me = await dataStore.getMyProfile();
  if (!me || !MONTH.test(month)) return null;
  return { username: me.username, recap: monthRecap(await dataStore.getPostsOfUser(me.id), month) };
}

/** My proofs of one month as a 9:16 image for Instagram, TikTok & co. Opened from my calendar. */
export default function RecapScreen() {
  const { month } = useLocalSearchParams<{ month: string }>();
  const { data, loading } = useFocusData(() => loadRecap(String(month)));
  const card = useRef<ComponentRef<typeof View>>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const { width, height } = useWindowDimensions();
  const cardWidth = Math.min(width - spacing.xl * 2, (height - 260) * STORY_ASPECT, 420);

  if (loading) return <Screen>{null}</Screen>;
  if (!data || data.recap.proofs === 0) {
    return (
      <Screen>
        <ScreenHeader back title={t.recap.title} />
        <EmptyState icon="calendar-outline" title={t.recap.empty} />
      </Screen>
    );
  }

  const share = async () => {
    setBusy(true);
    setFailed(false);
    try {
      await shareStory(card, t.recap.dialogTitle);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };
  const hasPrivate = data.recap.photos.length < data.recap.proofs;

  return (
    <Screen
      footer={
        STORY_SHARE_AVAILABLE ? (
          <Button label={t.share.button} onPress={() => void share()} loading={busy} testID="share-recap" />
        ) : (
          <Text style={[type.caption, styles.muted, styles.center]}>{t.share.phoneOnly}</Text>
        )
      }
    >
      <ScreenHeader back title={t.recap.title} />
      <View style={styles.preview}>
        <RecapCard ref={card} recap={data.recap} username={data.username} width={cardWidth} />
      </View>
      {hasPrivate ? <Text style={[type.caption, styles.muted, styles.center]}>{t.recap.privateNote}</Text> : null}
      {failed ? <Text style={[type.caption, styles.error, styles.center]}>{t.share.failed}</Text> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  preview: { alignItems: 'center', paddingVertical: spacing.sm },
  muted: { color: colors.textMuted },
  error: { color: colors.danger },
  center: { textAlign: 'center', marginTop: spacing.sm },
});
