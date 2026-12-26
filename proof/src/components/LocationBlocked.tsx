import { useRouter } from 'expo-router';
import { Linking, Platform, StyleSheet, View } from 'react-native';

import { Text } from '@/components/Text';
import { showDevTools } from '@/lib/devTools';
import { t } from '@/i18n';
import type { LocationAccess } from '@/services/tracking';
import { colors, spacing, type } from '@/theme';

import { Button } from './Button';

/** Shown instead of tracking when we have no location. */
export function LocationBlocked({ access, onRetry }: { access: LocationAccess; onRetry: () => void }) {
  const router = useRouter();
  const L = t.activity.location;
  const text = access === 'servicesOff' ? L.servicesOff : access === 'unavailable' ? L.unavailable : L.denied;
  return (
    <View style={styles.wrap}>
      <Text style={[type.title, styles.title]}>{L.title}</Text>
      <Text style={[type.body, styles.text]}>{text}</Text>
      <View style={styles.buttons}>
        {Platform.OS !== 'web' && access !== 'unavailable' ? (
          <Button label={L.openSettings} onPress={() => void Linking.openSettings()} />
        ) : null}
        <Button label={L.retry} variant="secondary" onPress={onRetry} />
        {showDevTools ? (
          <Button label={L.playback} variant="ghost" onPress={() => router.replace('/activity/result')} />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, justifyContent: 'center', gap: spacing.lg },
  title: { color: colors.text },
  text: { color: colors.textMuted },
  buttons: { gap: spacing.md, marginTop: spacing.lg },
});
