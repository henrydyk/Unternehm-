import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, View } from 'react-native';

import { FONT_SCALE, FontCap, Text } from '@/components/Text';
import { t } from '@/i18n';
import { colors, radius, spacing } from '@/theme';

/**
 * Says "Verifiziert" — never "garantiert echt". `onPhoto`: a dark glass pill
 * for photos; otherwise volt, for cards.
 */
export function ProofBadge({ compact = false, onPhoto = false }: { compact?: boolean; onPhoto?: boolean }) {
  return (
    <FontCap max={FONT_SCALE.tight}>
      <View
        style={[styles.badge, onPhoto ? styles.photo : styles.solid, compact && styles.compact]}
        accessibilityLabel={t.post.verified}
      >
        <Ionicons
          name="checkmark-circle"
          size={compact ? 14 : 15}
          color={onPhoto ? colors.accent : colors.accentText}
        />
        {!compact ? (
          <Text style={[styles.text, { color: onPhoto ? colors.text : colors.accentText }]}>{t.post.verified}</Text>
        ) : null}
      </View>
    </FontCap>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 5,
    alignSelf: 'flex-start',
  },
  solid: { backgroundColor: colors.accent },
  photo: { backgroundColor: colors.scrim },
  compact: { paddingHorizontal: 5, paddingVertical: 5 },
  text: { fontSize: 12, lineHeight: 15, fontWeight: '800' },
});
