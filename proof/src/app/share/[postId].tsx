import { useLocalSearchParams } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { STORY_ASPECT, StoryCard } from '@/components/StoryCard';
import { Text } from '@/components/Text';
import { dataStore } from '@/data';
import { useSession } from '@/data/session';
import { useFocusData } from '@/hooks/useFocusData';
import { t } from '@/i18n';
import { shareStory, STORY_SHARE_AVAILABLE } from '@/services/storyShare';
import { colors, spacing, type } from '@/theme';
import { effectiveStreak } from '@/verification/streak';
import { berlinDate } from '@/verification/time';

async function loadStory(postId: string) {
  const [item, me] = await Promise.all([dataStore.getPost(postId), dataStore.getMyProfile()]);
  const streak = me ? effectiveStreak(me.streakCurrent, me.lastProofDate, berlinDate(new Date())) : 0;
  return { item, streak };
}

/** Own proof as a 9:16 image for Instagram, TikTok & co. Others' photos are not shareable. */
export default function ShareScreen() {
  const { postId } = useLocalSearchParams<{ postId: string }>();
  const { userId: me } = useSession();
  const { data, loading } = useFocusData(() => loadStory(String(postId)));
  const card = useRef<ComponentRef<typeof View>>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const { width, height } = useWindowDimensions();
  // Fits the screen with room for the header and the button.
  const cardWidth = Math.min(width - spacing.xl * 2, (height - 230) * STORY_ASPECT, 420);

  if (loading || !data) return <Screen>{null}</Screen>;
  const { item, streak } = data;
  if (!item || item.author.id !== me) {
    return (
      <Screen>
        <ScreenHeader back title={t.share.title} />
        <EmptyState icon="image-outline" title={t.share.notFound} text={t.share.notFoundText} />
      </Screen>
    );
  }

  const share = async () => {
    setBusy(true);
    setFailed(false);
    try {
      await shareStory(card, t.share.dialogTitle);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen
      footer={
        STORY_SHARE_AVAILABLE ? (
          <Button label={t.share.button} onPress={() => void share()} loading={busy} testID="share-story" />
        ) : (
          <Text style={[type.caption, styles.muted, styles.center]}>{t.share.phoneOnly}</Text>
        )
      }
    >
      <ScreenHeader back title={t.share.title} />
      <View style={styles.preview}>
        <StoryCard ref={card} item={item} streak={streak} width={cardWidth} />
      </View>
      {failed ? <Text style={[type.caption, styles.error, styles.center]}>{t.share.failed}</Text> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  preview: { alignItems: 'center', paddingVertical: spacing.sm },
  muted: { color: colors.textMuted },
  error: { color: colors.danger },
  center: { textAlign: 'center' },
});
