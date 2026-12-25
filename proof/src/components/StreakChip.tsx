import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text } from 'react-native';

import { dataStore } from '@/data';
import { useFocusData } from '@/hooks/useFocusData';
import { t } from '@/i18n';
import { colors, radius, spacing, type } from '@/theme';
import { effectiveStreak } from '@/verification/streak';
import { berlinDate } from '@/verification/time';

/** Own streak in the feed header. Lights up once today's proof is posted. */
export function StreakChip() {
  const router = useRouter();
  const { data: me } = useFocusData(() => dataStore.getMyProfile());
  if (!me) return null;
  const today = berlinDate(new Date());
  const streak = effectiveStreak(me.streakCurrent, me.lastProofDate, today);
  const done = me.lastProofDate === today;

  return (
    <Pressable
      onPress={() => router.navigate('/profile')}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={done ? t.feed.streakDone(streak) : t.feed.streakOpen(streak)}
      style={({ pressed }) => [styles.chip, done && styles.chipDone, pressed && styles.pressed]}
      testID="streak-chip"
    >
      <Ionicons name="flame" size={18} color={done ? colors.accentText : colors.accent} />
      <Text style={[type.numberSm, styles.number, done && styles.numberDone]}>{streak}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    height: 36,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.accent,
  },
  chipDone: { backgroundColor: colors.accent },
  pressed: { opacity: 0.7 },
  number: { color: colors.text, fontSize: 18, lineHeight: 22 },
  numberDone: { color: colors.accentText },
});
