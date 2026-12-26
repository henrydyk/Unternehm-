import Ionicons from '@expo/vector-icons/Ionicons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { Button } from '@/components/Button';
import { Photo } from '@/components/ProofPhoto';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { dataStore } from '@/data';
import { DataStoreError } from '@/data/DataStore';
import { isPlaceholderPhoto } from '@/data/photos';
import { SEED_PHOTO_SCHEME } from '@/data/seed';
import { useFocusData } from '@/hooks/useFocusData';
import { t } from '@/i18n';
import { errorText } from '@/lib/errors';
import { showDevTools } from '@/lib/devTools';
import { toSquareJpeg } from '@/services/squareImage';
import { colors, radius, spacing, type } from '@/theme';

const PICTURE_OPTIONS =
  Platform.OS === 'web' ? { quality: 0.7, scale: 0.5, imageType: 'jpg' as const } : { quality: 0.7 };

/** A live selfie as reaction: front camera only, never the gallery. */
export default function LiveReactScreen() {
  const router = useRouter();
  const C = t.camera;
  const { postId } = useLocalSearchParams<{ postId: string }>();
  const { data: item, loading } = useFocusData(() => dataStore.getPost(String(postId)));
  const [permission, requestPermission] = useCameraPermissions();
  const [hasCamera, setHasCamera] = useState(true);
  const [ready, setReady] = useState(false);
  const [shot, setShot] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const camera = useRef<CameraView>(null);
  const { width, height } = useWindowDimensions();
  const frame = Math.min(width - spacing.xl * 2, height - 380, 380);

  // Browser and simulator: is there a camera at all?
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

  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  const capture = async () => {
    const cam = camera.current;
    if (!cam || !ready || busy) return;
    setBusy(true);
    setError(null);
    try {
      if (Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      const photo = await cam.takePictureAsync(PICTURE_OPTIONS);
      setShot(photo.uri);
    } catch {
      setError(C.failed);
    } finally {
      setBusy(false);
    }
  };

  const send = async () => {
    if (!shot || busy) return;
    setBusy(true);
    setError(null);
    try {
      const uri = isPlaceholderPhoto(shot) ? shot : await toSquareJpeg(shot);
      await dataStore.setLiveReaction(String(postId), uri);
      close();
    } catch (e) {
      setError(
        e instanceof DataStoreError && e.code === 'notAllowed' ? t.live.notAllowed : errorText(e, t.live.failed),
      );
      setBusy(false);
    }
  };

  const devLink =
    showDevTools && dataStore.backend === 'local' ? (
      <Button label={t.live.devPhoto} variant="ghost" onPress={() => setShot(`${SEED_PHOTO_SCHEME}dev/run/0/front`)} />
    ) : null;

  const header = (
    <View style={styles.header}>
      <Pressable onPress={close} hitSlop={12} accessibilityRole="button" accessibilityLabel={C.close}>
        <Ionicons name="close" size={28} color={colors.text} />
      </Pressable>
      <Text style={[type.navTitle, styles.text]}>{t.live.title}</Text>
      <View style={styles.headerSide} />
    </View>
  );

  if (loading || !permission) {
    return (
      <Screen>
        {header}
        <View style={styles.center}>
          <ActivityIndicator color={colors.text} />
        </View>
      </Screen>
    );
  }
  if (!item || !item.canInteract) {
    return (
      <Screen>
        {header}
        <View style={styles.center}>
          <Text style={[type.bodyBold, styles.text, styles.centerText]}>
            {item ? t.live.notAllowed : t.live.notFound}
          </Text>
        </View>
      </Screen>
    );
  }

  const intro = (
    <View style={styles.intro}>
      <View style={styles.postThumb}>
        <Photo uri={item.photos.back} front={false} />
      </View>
      <View style={styles.grow}>
        <Text style={[type.bodyBold, styles.text]} numberOfLines={1}>
          {t.live.to(item.author.username)}
        </Text>
        <Text style={[type.caption, styles.muted]}>{t.live.hint}</Text>
      </View>
    </View>
  );

  // --- Taken: send or retake -------------------------------------------
  if (shot) {
    return (
      <Screen
        footer={
          <View style={styles.footer}>
            <Button label={t.live.send} onPress={() => void send()} loading={busy} testID="live-send" />
            <Button label={t.live.retake} variant="ghost" onPress={() => setShot(null)} disabled={busy} />
          </View>
        }
      >
        {header}
        {intro}
        <View style={[styles.frame, { width: frame, height: frame }]}>
          <Photo uri={shot} front />
        </View>
        {error ? <Text style={[type.body, styles.error]}>{error}</Text> : null}
      </Screen>
    );
  }

  // --- No camera / not allowed ---------------------------------------
  if (!hasCamera || !permission.granted) {
    const canAsk = hasCamera && permission.canAskAgain;
    return (
      <Screen>
        {header}
        {intro}
        <View style={styles.blocked}>
          <Text style={[type.body, styles.muted]}>{!hasCamera ? C.unavailable : canAsk ? t.live.hint : C.denied}</Text>
          {canAsk ? <Button label={C.allow} onPress={() => void requestPermission()} /> : null}
          {hasCamera && !canAsk && Platform.OS !== 'web' ? (
            <Button label={C.openSettings} onPress={() => void Linking.openSettings()} />
          ) : null}
          {devLink}
        </View>
      </Screen>
    );
  }

  // --- Camera ----------------------------------------------------------
  return (
    <Screen>
      {header}
      {intro}
      <View style={[styles.frame, { width: frame, height: frame }]}>
        <CameraView
          ref={camera}
          style={StyleSheet.absoluteFill}
          facing="front"
          mirror
          mode="picture"
          onCameraReady={() => setReady(true)}
          onMountError={() => setHasCamera(false)}
        />
      </View>
      {error ? <Text style={[type.body, styles.error]}>{error}</Text> : null}
      <View style={styles.controls}>
        <Pressable
          onPress={() => void capture()}
          disabled={!ready || busy}
          accessibilityRole="button"
          accessibilityLabel={t.live.shutter}
          accessibilityState={{ disabled: !ready || busy }}
          testID="live-shutter"
          style={({ pressed }) => [styles.shutter, (!ready || busy) && styles.off, pressed && styles.pressed]}
        >
          {busy ? <ActivityIndicator color={colors.text} /> : <View style={styles.shutterInner} />}
        </Pressable>
      </View>
      {devLink}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: spacing.md },
  headerSide: { width: 28 },
  text: { color: colors.text },
  muted: { color: colors.textMuted },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  centerText: { textAlign: 'center' },
  intro: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: spacing.lg },
  postThumb: { width: 48, height: 64, borderRadius: radius.sm, overflow: 'hidden', backgroundColor: colors.surfaceAlt },
  grow: { flex: 1, gap: 2 },
  frame: {
    alignSelf: 'center',
    borderRadius: radius.xl,
    overflow: 'hidden',
    backgroundColor: colors.surfaceAlt,
  },
  blocked: { flex: 1, justifyContent: 'center', gap: spacing.lg },
  error: { color: colors.danger, textAlign: 'center', marginTop: spacing.md },
  controls: { alignItems: 'center', marginTop: spacing.xl },
  shutter: {
    width: 76,
    height: 76,
    borderRadius: 38,
    borderWidth: 4,
    borderColor: colors.text,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterInner: { width: 60, height: 60, borderRadius: 30, backgroundColor: colors.text },
  off: { opacity: 0.4 },
  pressed: { transform: [{ scale: 0.94 }] },
  footer: { gap: spacing.sm },
});
