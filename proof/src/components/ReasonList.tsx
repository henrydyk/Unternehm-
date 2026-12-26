import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/Text';
import type { RejectReason } from '@/data/types';
import { describeReason } from '@/lib/reasons';
import { colors, radius, spacing, type } from '@/theme';

export function ReasonList({ reasons }: { reasons: RejectReason[] }) {
  return (
    <View style={styles.list}>
      {reasons.map((reason) => (
        <View key={reason.code} style={styles.row}>
          <Ionicons name="close-circle" size={22} color={colors.danger} />
          <Text style={[type.body, styles.text]}>{describeReason(reason)}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
  row: {
    flexDirection: 'row',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.lg,
  },
  text: { color: colors.text, flex: 1 },
});
