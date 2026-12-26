import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FONT_SCALE, Text } from '@/components/Text';
import { useOnline } from '@/hooks/useOnline';
import { t } from '@/i18n';
import { colors, radius, spacing, type } from '@/theme';

/** Below the screen header (ScreenHeader minHeight), so the title stays readable. */
const HEADER_HEIGHT = 52;

/**
 * A small pill at the top while the server cannot be reached. It never takes
 * taps, so nothing underneath is blocked; it goes away with the next answer.
 */
export function OfflineBanner() {
  const online = useOnline();
  const insets = useSafeAreaInsets();
  if (online) return null;
  return (
    <View pointerEvents="none" style={[styles.wrap, { top: insets.top + HEADER_HEIGHT + spacing.xs }]}>
      <View style={styles.pill} accessibilityRole="alert" accessibilityLiveRegion="polite" testID="offline-banner">
        <Ionicons name="cloud-offline-outline" size={16} color={colors.onPrimary} />
        <Text style={[type.caption, styles.text]} maxFontSizeMultiplier={FONT_SCALE.tight}>
          {t.common.offlineBanner}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center', zIndex: 10 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
  },
  text: { color: colors.onPrimary },
});
