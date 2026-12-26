import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/Text';
import { colors, spacing, type } from '@/theme';

import { Button } from './Button';

interface EmptyStateProps {
  icon: ComponentProps<typeof Ionicons>['name'];
  title: string;
  text?: string;
  /** Optional button below the text, e.g. "Freunde finden". */
  action?: { label: string; onPress: () => void };
}

export function EmptyState({ icon, title, text, action }: EmptyStateProps) {
  return (
    <View style={styles.wrap}>
      <Ionicons name={icon} size={56} color={colors.textDim} />
      <Text style={[type.heading, styles.title]}>{title}</Text>
      {text ? <Text style={[type.body, styles.text]}>{text}</Text> : null}
      {action ? (
        <View style={styles.action}>
          <Button label={action.label} onPress={action.onPress} variant="secondary" />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md, padding: spacing.xxl },
  title: { color: colors.text, textAlign: 'center' },
  text: { color: colors.textMuted, textAlign: 'center' },
  action: { alignSelf: 'stretch', marginTop: spacing.sm },
});
