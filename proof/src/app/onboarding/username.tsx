import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { Button } from '@/components/Button';
import { OnboardingStep } from '@/components/OnboardingStep';
import { FONT_SCALE, Text } from '@/components/Text';
import { dataStore } from '@/data';
import { useOnboardingDraft } from '@/hooks/onboardingDraft';
import { t } from '@/i18n';
import { normalizeUsername, USERNAME_MAX, validateUsername } from '@/lib/username';
import { colors, inputReset, radius, spacing, type } from '@/theme';

export default function UsernameScreen() {
  const router = useRouter();
  const { draft, update } = useOnboardingDraft();
  const [value, setValue] = useState(draft.username ?? '');
  const [taken, setTaken] = useState(false);
  const [checking, setChecking] = useState(false);

  const formatError = value.length > 0 ? validateUsername(value) : null;
  const error = formatError
    ? t.onboarding.usernameErrors[formatError]
    : taken
      ? t.onboarding.usernameErrors.taken
      : null;

  async function submit() {
    const name = normalizeUsername(value);
    setChecking(true);
    const available = await dataStore.isUsernameAvailable(name);
    setChecking(false);
    if (!available) {
      setTaken(true);
      return;
    }
    update({ username: name });
    router.push('/onboarding/sports');
  }

  return (
    <OnboardingStep step={2} title={t.onboarding.usernameTitle} hint={t.onboarding.usernameHint}>
      <View style={styles.inputWrap}>
        <Text style={[type.number, styles.at]}>@</Text>
        <TextInput
          maxFontSizeMultiplier={FONT_SCALE.tight}
          value={value}
          onChangeText={(v) => {
            setValue(v.toLowerCase().replace(/\s/g, ''));
            setTaken(false);
          }}
          placeholder={t.onboarding.usernamePlaceholder}
          placeholderTextColor={colors.textDim}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="off"
          autoFocus
          maxLength={USERNAME_MAX}
          selectionColor={colors.primary}
          style={[type.numberSm, styles.input, inputReset]}
          returnKeyType="next"
          onSubmitEditing={() => {
            if (!formatError && value.length > 0) void submit();
          }}
        />
      </View>
      {error ? <Text style={[type.bodyBold, styles.error]}>{error}</Text> : null}
      <View style={styles.button}>
        <Button
          label={t.common.next}
          onPress={submit}
          loading={checking}
          disabled={value.length === 0 || !!formatError || taken}
        />
      </View>
    </OnboardingStep>
  );
}

const styles = StyleSheet.create({
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
  },
  at: { color: colors.textDim, marginRight: spacing.xs },
  input: { flex: 1, minWidth: 0, color: colors.text, paddingVertical: spacing.lg },
  error: { color: colors.danger, marginTop: spacing.lg },
  button: { marginTop: spacing.xxl },
});
