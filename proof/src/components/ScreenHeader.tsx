import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { FONT_SCALE, FontCap, Text } from '@/components/Text';
import { t } from '@/i18n';
import { colors, spacing, type } from '@/theme';

interface ScreenHeaderProps {
  /** Centered, short. */
  title?: string;
  /** Shows a back arrow on the left. */
  back?: boolean;
  /** What the back arrow does; default: go back, or to the feed if there is nothing to go back to (deep link). */
  onBack?: () => void;
  /** Left side instead of the back arrow. */
  left?: ReactNode;
  right?: ReactNode;
  /** Replaces the title, e.g. the wordmark on the feed. */
  center?: ReactNode;
}

/** Camera-app style: back on the left, title centered, actions on the right. */
export function ScreenHeader({ title, back = false, onBack, left, right, center }: ScreenHeaderProps) {
  const router = useRouter();
  const goBack = onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/')));
  return (
    <FontCap max={FONT_SCALE.tight}>
      <View style={styles.row}>
        <View style={[styles.side, styles.left]}>
          {back ? (
            <Pressable
              onPress={goBack}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel={t.common.back}
              style={styles.back}
            >
              <Ionicons name="chevron-back" size={28} color={colors.text} />
            </Pressable>
          ) : (
            left
          )}
        </View>
        <View style={styles.center}>
          {center ??
            (title ? (
              <Text style={[type.navTitle, styles.title]} numberOfLines={1} accessibilityRole="header">
                {title}
              </Text>
            ) : null)}
        </View>
        <View style={[styles.side, styles.right]}>{right}</View>
      </View>
    </FontCap>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 52,
    paddingVertical: spacing.xs,
    gap: spacing.sm,
  },
  side: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  left: { justifyContent: 'flex-start' },
  right: { justifyContent: 'flex-end' },
  center: { flexShrink: 1, maxWidth: '64%', alignItems: 'center' },
  back: { marginLeft: -spacing.sm },
  title: { color: colors.text, textAlign: 'center' },
});
