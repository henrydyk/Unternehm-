import * as Haptics from 'expo-haptics';
import { useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet } from 'react-native';

import { Text } from '@/components/Text';
import { colors, radius, spacing, type } from '@/theme';

interface HoldButtonProps {
  label: string;
  onComplete: () => void;
  /** How long to hold, in ms. */
  durationMs?: number;
  color?: string;
  disabled?: boolean;
}

/** Press and hold until the bar is full: no accidental stops in the pocket. */
export function HoldButton({ label, onComplete, durationMs = 1200, color = colors.danger, disabled }: HoldButtonProps) {
  const [progress] = useState(() => new Animated.Value(0));
  const animation = useRef<Animated.CompositeAnimation | null>(null);

  const start = () => {
    if (disabled) return;
    if (Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    animation.current = Animated.timing(progress, {
      toValue: 1,
      duration: durationMs,
      easing: Easing.linear,
      useNativeDriver: false,
    });
    animation.current.start(({ finished }) => {
      if (!finished) return;
      if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      progress.setValue(0);
      onComplete();
    });
  };

  const cancel = () => {
    animation.current?.stop();
    Animated.timing(progress, { toValue: 0, duration: 150, useNativeDriver: false }).start();
  };

  const width = progress.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      // Screen readers cannot hold: their "activate" stops right away.
      accessibilityActions={[{ name: 'activate' }]}
      onAccessibilityAction={() => !disabled && onComplete()}
      onPressIn={start}
      onPressOut={cancel}
      disabled={disabled}
      style={[styles.base, { borderColor: color }, disabled && styles.disabled]}
    >
      <Animated.View style={[styles.fill, { width, backgroundColor: color }]} />
      <Text style={[type.bodyBold, styles.label]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    height: 64,
    borderRadius: radius.pill,
    borderWidth: 2,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
  },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0 },
  label: { color: colors.text, fontSize: 17 },
  disabled: { opacity: 0.35 },
});
