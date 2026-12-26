import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { dataStore } from '@/data';
import { t } from '@/i18n';
import { isAgeGateBlocked } from '@/services/ageGate';
import { colors, spacing, type } from '@/theme';

const HOW_ICONS = ['flash', 'shield-checkmark', 'camera'] as const;

export default function WelcomeScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  // 5 heavy letters must fit on one line on every phone width.
  const logoSize = Math.min(112, Math.floor((width - 48) / 3.6));

  useFocusEffect(
    useCallback(() => {
      void isAgeGateBlocked().then((blocked) => {
        if (blocked) router.replace('/onboarding/blocked');
      });
    }, [router]),
  );

  return (
    <Screen
      scroll
      footer={
        <>
          <Button label={t.onboarding.start} onPress={() => router.push('/onboarding/birthdate')} />
          {dataStore.backend === 'local' ? (
            <>
              <Button
                label={t.onboarding.testUser}
                variant="secondary"
                onPress={() => router.push('/onboarding/test-user')}
              />
              <Text style={[type.caption, styles.hint]}>{t.onboarding.prototypeHint}</Text>
            </>
          ) : (
            <Text style={[type.caption, styles.hint]}>{t.onboarding.accountHint}</Text>
          )}
        </>
      }
    >
      <View style={styles.center}>
        <Text
          style={[type.hero, styles.logo, { fontSize: logoSize, lineHeight: logoSize * 1.05 }]}
          numberOfLines={1}
        >
          {t.app.name}
        </Text>
        <View style={styles.bar} />
        <Text style={[type.title, styles.tagline]}>{t.app.tagline}</Text>
        <View style={styles.how}>
          {t.onboarding.how.map((step, i) => (
            <View key={step.title} style={styles.step}>
              <View style={styles.stepIcon}>
                <Ionicons name={HOW_ICONS[i]} size={20} color={colors.text} />
              </View>
              <View style={styles.stepText}>
                <Text style={[type.bodyBold, styles.stepTitle]}>{step.title}</Text>
                <Text style={[type.caption, styles.muted]}>{step.text}</Text>
              </View>
            </View>
          ))}
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', gap: spacing.lg, paddingVertical: spacing.xl },
  logo: { color: colors.text, letterSpacing: -4 },
  bar: { width: 64, height: 8, borderRadius: 4, backgroundColor: colors.accent },
  tagline: { color: colors.textMuted },
  hint: { color: colors.textDim, textAlign: 'center' },
  how: { marginTop: spacing.xl, gap: spacing.lg },
  step: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  stepIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepText: { flex: 1 },
  stepTitle: { color: colors.text },
  muted: { color: colors.textMuted },
});
