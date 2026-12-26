import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/Text';
import { t } from '@/i18n';
import { colors, radius, spacing, type } from '@/theme';

import { Screen } from './Screen';
import { ScreenHeader } from './ScreenHeader';

const TOTAL_STEPS = 3;

interface OnboardingStepProps {
  step: number;
  title: string;
  hint?: string;
  children: ReactNode;
  footer?: ReactNode;
}

/** Shared frame: back arrow, progress bar, big title, short hint. */
export function OnboardingStep({ step, title, hint, children, footer }: OnboardingStepProps) {
  return (
    <Screen scroll footer={footer}>
      <ScreenHeader
        back
        right={<Text style={[type.caption, styles.counter]}>{t.onboarding.stepOf(step, TOTAL_STEPS)}</Text>}
      />
      <View style={styles.progress}>
        {Array.from({ length: TOTAL_STEPS }, (_, i) => (
          <View key={i} style={[styles.segment, i < step && styles.segmentDone]} />
        ))}
      </View>
      <Text style={[type.title, styles.title]}>{title}</Text>
      {hint ? <Text style={[type.body, styles.hint]}>{hint}</Text> : null}
      <View style={styles.body}>{children}</View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  counter: { color: colors.textMuted },
  progress: { flexDirection: 'row', gap: spacing.xs, marginBottom: spacing.xxl },
  segment: { flex: 1, height: 4, borderRadius: radius.pill, backgroundColor: colors.surfaceAlt },
  segmentDone: { backgroundColor: colors.primary },
  title: { color: colors.text, fontSize: 40, lineHeight: 44 },
  hint: { color: colors.textMuted, marginTop: spacing.md },
  body: { marginTop: spacing.xxl },
});
