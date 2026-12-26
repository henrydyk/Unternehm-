import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { t } from '@/i18n';
import { showDevTools } from '@/lib/devTools';
import { resetAgeGate } from '@/services/ageGate';
import { colors, spacing, type } from '@/theme';

/** Under 18: no account, no retry. Only a dev escape hatch in development. */
export default function BlockedScreen() {
  const router = useRouter();
  return (
    <Screen
      footer={
        showDevTools ? (
          <Button
            label={t.onboarding.devReset}
            variant="ghost"
            onPress={async () => {
              await resetAgeGate();
              router.replace('/onboarding');
            }}
          />
        ) : undefined
      }
    >
      <View style={styles.center}>
        <Ionicons name="lock-closed" size={56} color={colors.textMuted} />
        <Text style={[type.title, styles.title]}>{t.onboarding.blockedTitle}</Text>
        <Text style={[type.body, styles.text]}>{t.onboarding.blockedText}</Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', gap: spacing.lg },
  title: { color: colors.text, fontSize: 48, lineHeight: 52 },
  text: { color: colors.textMuted },
});
