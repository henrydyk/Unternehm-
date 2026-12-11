import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';

import { colors, radius, spacing, type } from '@/theme';

interface PillProps {
  label: string;
  onPress: () => void;
  /** Accent background, for the main action of a row. */
  primary?: boolean;
  disabled?: boolean;
  icon?: ComponentProps<typeof Ionicons>['name'];
  testID?: string;
}

/** Small rounded button for actions inside a row (Annehmen, Ablehnen, Teilen …). */
export function Pill({ label, onPress, primary = false, disabled = false, icon, testID }: PillProps) {
  const color = primary ? colors.accentText : colors.text;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      testID={testID}
      style={({ pressed }) => [
        styles.pill,
        primary && styles.primary,
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      {icon ? <Ionicons name={icon} size={16} color={color} /> : null}
      <Text style={[type.caption, { color }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceAlt,
  },
  primary: { backgroundColor: colors.accent },
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.4 },
});
