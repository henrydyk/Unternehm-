import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { t } from '@/i18n';
import { colors, spacing, type } from '@/theme';

interface ScreenHeaderProps {
  title?: string;
  /** Shows a back arrow on the left. */
  back?: boolean;
  right?: ReactNode;
}

export function ScreenHeader({ title, back = false, right }: ScreenHeaderProps) {
  const router = useRouter();
  return (
    <View style={styles.row}>
      {back ? (
        <Pressable
          onPress={() => router.back()}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel={t.common.back}
          style={styles.back}
        >
          <Ionicons name="chevron-back" size={28} color={colors.text} />
        </Pressable>
      ) : null}
      <Text style={[type.title, styles.title]} numberOfLines={1}>
        {title}
      </Text>
      {right ? <View>{right}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 56,
    paddingVertical: spacing.sm,
    gap: spacing.sm,
  },
  back: { marginLeft: -spacing.sm },
  title: { color: colors.text, flex: 1 },
});
