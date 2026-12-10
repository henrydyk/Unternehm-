import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { colors, spacing, type } from '@/theme';

interface EmptyStateProps {
  icon: ComponentProps<typeof Ionicons>['name'];
  title: string;
  text?: string;
}

export function EmptyState({ icon, title, text }: EmptyStateProps) {
  return (
    <View style={styles.wrap}>
      <Ionicons name={icon} size={56} color={colors.textDim} />
      <Text style={[type.heading, styles.title]}>{title}</Text>
      {text ? <Text style={[type.body, styles.text]}>{text}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md, padding: spacing.xxl },
  title: { color: colors.text, textAlign: 'center' },
  text: { color: colors.textMuted, textAlign: 'center' },
});
