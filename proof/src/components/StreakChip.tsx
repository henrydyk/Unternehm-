import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet } from 'react-native';

import { FONT_SCALE, FontCap, Text } from '@/components/Text';
import type { PublicProfile } from '@/data/types';
import { t } from '@/i18n';
import { colors, spacing, type } from '@/theme';
import { effectiveStreak } from '@/verification/streak';
import { berlinDate } from '@/verification/time';

/** Own streak in the home header. The flame lights up once today's proof is posted. */
export function StreakChip({ profile }: { profile: Pick<PublicProfile, 'streakCurrent' | 'lastProofDate'> }) {
  const router = useRouter();
  const today = berlinDate(new Date());
  const streak = effectiveStreak(profile.streakCurrent, profile.lastProofDate, today);
  const done = profile.lastProofDate === today;

  return (
    <FontCap max={FONT_SCALE.tight}>
      <Pressable
        onPress={() => router.navigate('/profile')}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={done ? t.feed.streakDone(streak) : t.feed.streakOpen(streak)}
        style={({ pressed }) => [styles.chip, pressed && styles.pressed]}
        testID="streak-chip"
      >
        <Ionicons name={done ? 'flame' : 'flame-outline'} size={22} color={done ? colors.accent : colors.textMuted} />
        <Text style={[type.numberSm, styles.number]}>{streak}</Text>
      </Pressable>
    </FontCap>
  );
}

const styles = StyleSheet.create({
  chip: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingHorizontal: spacing.xs },
  pressed: { opacity: 0.7 },
  number: { color: colors.text, fontSize: 18, lineHeight: 22 },
});
