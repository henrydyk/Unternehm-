import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { PublicProfile } from '@/data/types';
import { useNow } from '@/hooks/useNow';
import { t } from '@/i18n';
import { formatCountdown } from '@/lib/format';
import { colors, spacing, type } from '@/theme';
import { effectiveStreak, streakStatus } from '@/verification/streak';
import { berlinDate, msUntilBerlinMidnight } from '@/verification/time';

/** Height the feed keeps free at the bottom so the last post is not hidden. */
export const CAPTURE_AREA_HEIGHT = 150;

type StreakFields = Pick<PublicProfile, 'streakCurrent' | 'lastProofDate'>;

/**
 * The one main action, floating over the feed: a round shutter that starts a
 * proof, with today's streak status underneath.
 */
export function CaptureButton({ profile }: { profile: StreakFields | null }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const now = new Date(useNow(true, 30_000));
  const caption = profile ? captionFor(profile, now) : null;

  return (
    <View style={[styles.area, { paddingBottom: insets.bottom + spacing.md }]} pointerEvents="box-none">
      <LinearGradient
        colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.85)', colors.bg]}
        locations={[0, 0.45, 1]}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      <Pressable
        onPress={() => {
          if (Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          router.push('/start');
        }}
        accessibilityRole="button"
        accessibilityLabel={t.feed.capture}
        accessibilityHint={caption?.text}
        hitSlop={8}
        style={({ pressed }) => [styles.ring, pressed && styles.pressed]}
        testID="capture"
      >
        <View style={styles.inner} />
      </Pressable>
      {caption ? (
        <Text style={[type.caption, styles.caption, caption.done && styles.done]} numberOfLines={1}>
          {caption.text}
        </Text>
      ) : null}
    </View>
  );
}

function captionFor(profile: StreakFields, now: Date): { text: string; done: boolean } {
  const today = berlinDate(now);
  const streak = effectiveStreak(profile.streakCurrent, profile.lastProofDate, today);
  switch (streakStatus(profile.streakCurrent, profile.lastProofDate, today)) {
    case 'safe':
      return { text: t.feed.captureDone(streak), done: true };
    case 'atRisk':
      return { text: t.feed.captureAtRisk(formatCountdown(msUntilBerlinMidnight(now))), done: false };
    default:
      return { text: t.feed.captureNone, done: false };
  }
}

const styles = StyleSheet.create({
  area: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    minHeight: CAPTURE_AREA_HEIGHT,
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: spacing.sm,
  },
  ring: {
    width: 78,
    height: 78,
    borderRadius: 39,
    borderWidth: 5,
    borderColor: colors.text,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inner: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.text },
  pressed: { transform: [{ scale: 0.92 }] },
  caption: { color: colors.textMuted, fontWeight: '600' },
  done: { color: colors.text },
});
