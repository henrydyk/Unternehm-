import * as Haptics from 'expo-haptics';
import { ActivityIndicator, Platform, Pressable, StyleSheet } from 'react-native';

import { FONT_SCALE, FontCap, Text } from '@/components/Text';
import { colors, radius, spacing, type } from '@/theme';

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost';

interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: Variant;
  disabled?: boolean;
  loading?: boolean;
  testID?: string;
}

const background: Record<Variant, string> = {
  primary: colors.primary,
  secondary: colors.surfaceAlt,
  danger: colors.danger,
  ghost: 'transparent',
};

const foreground: Record<Variant, string> = {
  primary: colors.onPrimary,
  secondary: colors.text,
  danger: colors.text,
  ghost: colors.textMuted,
};

export function Button({ label, onPress, variant = 'primary', disabled, loading, testID }: ButtonProps) {
  const inactive = disabled || loading;
  return (
    <FontCap max={FONT_SCALE.tight}>
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityState={{ disabled: !!inactive, busy: !!loading }}
        disabled={inactive}
        onPress={() => {
          if (Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          onPress();
        }}
        style={({ pressed }) => [
          styles.base,
          { backgroundColor: background[variant] },
          variant === 'ghost' && styles.ghost,
          inactive && styles.disabled,
          pressed && styles.pressed,
        ]}
      >
        {loading ? (
          <ActivityIndicator color={foreground[variant]} />
        ) : (
          <Text style={[type.bodyBold, styles.label, { color: foreground[variant] }]}>{label}</Text>
        )}
      </Pressable>
    </FontCap>
  );
}

const styles = StyleSheet.create({
  base: {
    height: 56,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
  },
  ghost: { height: 44 },
  label: { fontSize: 17 },
  disabled: { opacity: 0.35 },
  pressed: { opacity: 0.8, transform: [{ scale: 0.98 }] },
});
