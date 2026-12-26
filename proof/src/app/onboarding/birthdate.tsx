import { useRouter } from 'expo-router';
import { useRef, useState, type Ref } from 'react';
import { StyleSheet, TextInput, View, type TextInputInstance } from 'react-native';

import { Button } from '@/components/Button';
import { OnboardingStep } from '@/components/OnboardingStep';
import { FONT_SCALE, Text } from '@/components/Text';
import { useOnboardingDraft } from '@/hooks/onboardingDraft';
import { t } from '@/i18n';
import { blockAgeGate } from '@/services/ageGate';
import { colors, inputReset, radius, spacing, type } from '@/theme';
import { checkBirthdate } from '@/verification/age';
import { berlinDate } from '@/verification/time';

function digits(value: string, max: number): string {
  return value.replace(/\D/g, '').slice(0, max);
}

export default function BirthdateScreen() {
  const router = useRouter();
  const { update } = useOnboardingDraft();
  const [day, setDay] = useState('');
  const [month, setMonth] = useState('');
  const [year, setYear] = useState('');
  const [error, setError] = useState<string | null>(null);
  const monthRef = useRef<TextInputInstance>(null);
  const yearRef = useRef<TextInputInstance>(null);

  const complete = day.length >= 1 && month.length >= 1 && year.length === 4;

  async function submit() {
    const iso = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
    const result = checkBirthdate(iso, berlinDate(new Date()));
    if (result.ok) {
      update({ birthdate: iso });
      router.push('/onboarding/username');
      return;
    }
    if (result.reason === 'tooYoung') {
      // Remember only the fact, not the date, and do not offer a retry.
      await blockAgeGate();
      router.replace('/onboarding/blocked');
      return;
    }
    setError(t.onboarding.birthdateErrors[result.reason]);
  }

  return (
    <OnboardingStep step={1} title={t.onboarding.birthdateTitle} hint={t.onboarding.birthdateHint}>
      <View style={styles.row}>
        <DateField
          value={day}
          placeholder={t.onboarding.day}
          maxLength={2}
          autoFocus
          onChange={(v) => {
            setDay(digits(v, 2));
            setError(null);
            if (digits(v, 2).length === 2) monthRef.current?.focus();
          }}
        />
        <DateField
          ref={monthRef}
          value={month}
          placeholder={t.onboarding.month}
          maxLength={2}
          onChange={(v) => {
            setMonth(digits(v, 2));
            setError(null);
            if (digits(v, 2).length === 2) yearRef.current?.focus();
          }}
        />
        <DateField
          ref={yearRef}
          value={year}
          placeholder={t.onboarding.year}
          maxLength={4}
          wide
          onChange={(v) => {
            setYear(digits(v, 4));
            setError(null);
          }}
        />
      </View>
      {error ? <Text style={[type.bodyBold, styles.error]}>{error}</Text> : null}
      <View style={styles.button}>
        <Button label={t.common.next} onPress={submit} disabled={!complete} />
      </View>
    </OnboardingStep>
  );
}

interface DateFieldProps {
  ref?: Ref<TextInputInstance>;
  value: string;
  placeholder: string;
  maxLength: number;
  wide?: boolean;
  autoFocus?: boolean;
  onChange: (value: string) => void;
}

function DateField({ ref, value, placeholder, maxLength, wide, autoFocus, onChange }: DateFieldProps) {
  return (
    <TextInput
      maxFontSizeMultiplier={FONT_SCALE.tight}
      ref={ref}
      value={value}
      onChangeText={onChange}
      placeholder={placeholder}
      placeholderTextColor={colors.textDim}
      keyboardType="number-pad"
      maxLength={maxLength}
      autoFocus={autoFocus}
      selectionColor={colors.primary}
      style={[type.number, styles.field, wide && styles.wide, inputReset]}
      accessibilityLabel={placeholder}
    />
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.md },
  field: {
    flex: 1,
    minWidth: 0,
    color: colors.text,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    paddingVertical: spacing.lg,
    textAlign: 'center',
  },
  wide: { flex: 1.8 },
  error: { color: colors.danger, marginTop: spacing.lg },
  button: { marginTop: spacing.xxl },
});
