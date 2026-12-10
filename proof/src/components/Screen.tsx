import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, spacing } from '@/theme';

interface ScreenProps {
  children: ReactNode;
  /** Wraps content in a ScrollView. Lists (FlatList) should pass false. */
  scroll?: boolean;
  /** Pinned to the bottom (e.g. a primary button), above the home indicator. */
  footer?: ReactNode;
  /** Set false inside tabs: the tab bar already handles the bottom inset. */
  bottomInset?: boolean;
  contentStyle?: ViewStyle;
}

/** Dark background + safe areas. We build our own headers (headerShown: false). */
export function Screen({ children, scroll = false, footer, bottomInset = true, contentStyle }: ScreenProps) {
  const insets = useSafeAreaInsets();
  const bottom = bottomInset ? Math.max(insets.bottom, spacing.lg) : spacing.lg;

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      {scroll ? (
        <ScrollView
          style={styles.flex}
          contentContainerStyle={[styles.content, !footer && { paddingBottom: bottom }, contentStyle]}
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.flex, styles.content, contentStyle]}>{children}</View>
      )}
      {footer ? <View style={[styles.footer, { paddingBottom: bottom }]}>{footer}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  content: { paddingHorizontal: spacing.xl, flexGrow: 1 },
  footer: { paddingHorizontal: spacing.xl, paddingTop: spacing.md, gap: spacing.md },
});
