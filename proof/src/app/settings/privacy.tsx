import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, View } from 'react-native';

import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Text } from '@/components/Text';
import { t } from '@/i18n';
import { colors, radius, spacing, type } from '@/theme';

/** Placeholder — must be replaced by a reviewed privacy policy before launch. */
export default function PrivacyScreen() {
  return (
    <Screen scroll>
      <ScreenHeader back title={t.settings.privacy} />
      <View style={styles.warning}>
        <Text style={[type.label, styles.badge]}>{t.settings.privacyPlaceholderBadge}</Text>
        <Text style={[type.body, styles.text]}>{t.settings.privacyPlaceholderText}</Text>
      </View>
      <Text style={[type.heading, styles.heading]}>{t.settings.privacyPrinciplesTitle}</Text>
      <View style={styles.list}>
        {t.settings.privacyPrinciples.map((line) => (
          <View key={line} style={styles.item}>
            <Ionicons name="checkmark-circle" size={20} color={colors.text} />
            <Text style={[type.body, styles.text, styles.itemText]}>{line}</Text>
          </View>
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  warning: {
    borderWidth: 2,
    borderColor: colors.warning,
    borderStyle: 'dashed',
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.sm,
    marginTop: spacing.lg,
  },
  badge: { color: colors.warning },
  text: { color: colors.text },
  heading: { color: colors.text, marginTop: spacing.xxl, marginBottom: spacing.lg },
  list: { gap: spacing.md },
  item: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  itemText: { flex: 1 },
});
