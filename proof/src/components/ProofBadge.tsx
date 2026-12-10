import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, Text, View } from 'react-native';

import { t } from '@/i18n';
import { colors, radius, spacing, type } from '@/theme';

/** Says "Verifiziert" — never "garantiert echt". */
export function ProofBadge({ compact = false }: { compact?: boolean }) {
  return (
    <View style={[styles.badge, compact && styles.compact]} accessibilityLabel={t.post.verified}>
      <Ionicons name="checkmark-circle" size={compact ? 14 : 16} color={colors.accentText} />
      {!compact ? <Text style={[type.label, styles.text]}>{t.post.verified}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.accent,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 5,
    alignSelf: 'flex-start',
  },
  compact: { paddingHorizontal: 5, paddingVertical: 5 },
  text: { color: colors.accentText },
});
