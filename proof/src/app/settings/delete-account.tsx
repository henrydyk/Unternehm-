import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { FONT_SCALE, Text } from '@/components/Text';
import { dataStore } from '@/data';
import { useFocusData } from '@/hooks/useFocusData';
import { t } from '@/i18n';
import { colors, inputReset, radius, spacing, type } from '@/theme';

/** Deletes the user and all their data. Requires typing the username. */
export default function DeleteAccountScreen() {
  const { data: me } = useFocusData(() => dataStore.getMyProfile());
  const [confirm, setConfirm] = useState('');
  const [deleting, setDeleting] = useState(false);
  const matches = !!me && confirm.trim().toLowerCase() === me.username;

  return (
    <Screen scroll>
      <ScreenHeader back />
      <Ionicons name="warning" size={48} color={colors.danger} />
      <Text style={[type.title, styles.title]}>{t.settings.deleteTitle}</Text>
      <Text style={[type.body, styles.text]}>{t.settings.deleteText}</Text>
      {me ? (
        <View style={styles.confirm}>
          <Text style={[type.caption, styles.muted]}>{t.settings.deleteConfirmHint(me.username)}</Text>
          <TextInput
            maxFontSizeMultiplier={FONT_SCALE.tight}
            value={confirm}
            onChangeText={setConfirm}
            autoCapitalize="none"
            autoCorrect={false}
            placeholder={me.username}
            placeholderTextColor={colors.textDim}
            selectionColor={colors.danger}
            style={[type.bodyBold, styles.input, inputReset]}
          />
        </View>
      ) : null}
      <View style={styles.button}>
        <Button
          label={t.settings.deleteConfirm}
          variant="danger"
          disabled={!matches}
          loading={deleting}
          onPress={async () => {
            setDeleting(true);
            // Signs out afterwards; the root guard then shows onboarding.
            await dataStore.deleteAccount();
          }}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { color: colors.text, fontSize: 40, lineHeight: 44, marginTop: spacing.lg },
  text: { color: colors.textMuted, marginTop: spacing.md },
  muted: { color: colors.textMuted },
  confirm: { marginTop: spacing.xxl, gap: spacing.sm },
  input: {
    color: colors.text,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
  },
  button: { marginTop: spacing.xl },
});
