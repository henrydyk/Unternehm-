import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Platform, StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Text } from '@/components/Text';
import { t } from '@/i18n';
import { usernameFromInvite } from '@/lib/invite';
import { colors, radius, spacing, type } from '@/theme';

/** How long "no Proof code" stays up before the next code counts. */
const WRONG_CODE_MS = 2500;

/** Scans a friend's Proof code and opens the add-friend screen. Nothing is stored. */
export default function ScanScreen() {
  const router = useRouter();
  const [permission, requestPermission] = useCameraPermissions();
  const [hasCamera, setHasCamera] = useState(true);
  const [wrongCode, setWrongCode] = useState(false);
  // The scanner fires many times a second: act once, ignore repeats of a wrong code.
  const handled = useRef(false);
  const lastWrong = useRef(0);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    let cancelled = false;
    void CameraView.isAvailableAsync()
      .then((available) => {
        if (!cancelled && !available) setHasCamera(false);
      })
      .catch(() => {
        if (!cancelled) setHasCamera(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!wrongCode) return;
    const timer = setTimeout(() => setWrongCode(false), WRONG_CODE_MS);
    return () => clearTimeout(timer);
  }, [wrongCode]);

  const onScanned = ({ data }: BarcodeScanningResult) => {
    if (handled.current) return;
    const username = usernameFromInvite(data);
    if (username) {
      handled.current = true;
      router.replace({ pathname: '/add/[username]', params: { username } });
      return;
    }
    if (Date.now() - lastWrong.current > WRONG_CODE_MS) {
      lastWrong.current = Date.now();
      setWrongCode(true);
    }
  };

  const header = <ScreenHeader back title={t.scan.title} />;

  if (!permission) {
    return (
      <Screen>
        {header}
        <View style={styles.center}>
          <ActivityIndicator color={colors.text} />
        </View>
      </Screen>
    );
  }

  if (!hasCamera || !permission.granted) {
    const canAsk = hasCamera && permission.canAskAgain;
    return (
      <Screen>
        {header}
        <View style={styles.blocked}>
          <Text style={[type.title, styles.text]}>{t.scan.permissionTitle}</Text>
          <Text style={[type.body, styles.muted]}>
            {!hasCamera ? t.scan.unavailable : canAsk ? t.scan.permissionText : t.scan.denied}
          </Text>
          {canAsk ? <Button label={t.scan.allow} onPress={() => void requestPermission()} /> : null}
          {hasCamera && !canAsk && Platform.OS !== 'web' ? (
            <Button label={t.camera.openSettings} onPress={() => void Linking.openSettings()} />
          ) : null}
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      {header}
      <View style={styles.viewfinder}>
        <CameraView
          style={StyleSheet.absoluteFill}
          facing="back"
          barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
          onBarcodeScanned={onScanned}
          onMountError={() => setHasCamera(false)}
        />
        <View style={styles.frame} pointerEvents="none" />
      </View>
      <Text style={[type.body, wrongCode ? styles.error : styles.muted, styles.hint]}>
        {wrongCode ? t.scan.wrongCode : t.scan.hint}
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  blocked: { flex: 1, justifyContent: 'center', gap: spacing.lg },
  text: { color: colors.text },
  muted: { color: colors.textMuted },
  error: { color: colors.danger },
  viewfinder: {
    aspectRatio: 3 / 4,
    borderRadius: radius.xl,
    overflow: 'hidden',
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.md,
  },
  frame: {
    width: '62%',
    aspectRatio: 1,
    borderWidth: 3,
    borderColor: colors.primary,
    borderRadius: radius.lg,
  },
  hint: { textAlign: 'center', marginTop: spacing.lg },
});
