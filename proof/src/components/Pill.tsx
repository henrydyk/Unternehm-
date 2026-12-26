import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { FONT_SCALE, FontCap, Text } from '@/components/Text';
import { colors, radius, spacing, type } from '@/theme';

interface PillProps {
  label: string;
  onPress: () => void;
  /** White background, for the main action of a row. */
  primary?: boolean;
  disabled?: boolean;
  icon?: ComponentProps<typeof Ionicons>['name'];
  testID?: string;
}

/** Small rounded button for actions inside a row (Annehmen, Ablehnen, Teilen …). */
export function Pill({ label, onPress, primary = false, disabled = false, icon, testID }: PillProps) {
  const color = primary ? colors.onPrimary : colors.text;
  return (
    <FontCap max={FONT_SCALE.tight}>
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
        <Text style={[type.caption, styles.label, { color }]}>{label}</Text>
      </Pressable>
    </FontCap>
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
  primary: { backgroundColor: colors.primary },
  label: { fontWeight: '700' },
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.4 },
});
