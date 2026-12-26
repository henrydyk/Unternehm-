import Ionicons from '@expo/vector-icons/Ionicons';
import { CameraView, useCameraPermissions, type CameraType } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, Linking, Platform, Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { dataStore } from '@/data';
import { SEED_PHOTO_SCHEME } from '@/data/seed';
import type { Sport } from '@/data/types';
import { usePostDraft } from '@/hooks/postDraft';
import { t } from '@/i18n';
import { showDevTools } from '@/lib/devTools';
import { postErrorText } from '@/lib/postErrors';
import { colors, radius, spacing, type } from '@/theme';
import { checkPostAllowed } from '@/verification/post';

/** After the back photo, the front photo is taken by itself after this pause. */
const FRONT_DELAY_MS = 1200;

/** Smaller photos in the browser preview: they are kept in localStorage. */
const PICTURE_OPTIONS =
  Platform.OS === 'web' ? { quality: 0.7, scale: 0.5, imageType: 'jpg' as const } : { quality: 0.7 };

interface Eligibility {
  activityId: string;
  sport: Sport | null;
  /** null = may post */
  error: string | null;
}

/** Live camera only: back photo, then front photo right after. No gallery. */
export default function CameraScreen() {
  const router = useRouter();
  const C = t.camera;
  const { activityId } = useLocalSearchParams<{ activityId?: string }>();
  const { setDraft } = usePostDraft();
  const [permission, requestPermission] = useCameraPermissions();

  const [eligibility, setEligibility] = useState<Eligibility | null>(null);
  const [hasCamera, setHasCamera] = useState(true);
  const [side, setSide] = useState<CameraType>('back');
  const [backUri, setBackUri] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const camera = useRef<CameraView>(null);

  // May this activity still be posted? (The DataStore checks again on posting.)
  useEffect(() => {
    if (!activityId) return;
    let cancelled = false;
    void Promise.all([dataStore.getActivity(activityId), dataStore.getPostOfActivity(activityId)]).then(
      ([activity, post]) => {
        if (cancelled) return;
        const own = activity && activity.userId === dataStore.getSessionUserId() ? activity : null;
        const refusal = own ? checkPostAllowed(own, post !== null, Date.now()) : 'not_found';
        setEligibility({ activityId, sport: own?.sport ?? null, error: refusal ? postErrorText(refusal) : null });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [activityId]);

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

  const capture = async () => {
    const cam = camera.current;
    if (!cam || !ready || busy || !activityId) return;
    setBusy(true);
    setFailed(false);
    try {
      if (Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      const photo = await cam.takePictureAsync(PICTURE_OPTIONS);
      if (side === 'back') {
        setBackUri(photo.uri);
        setReady(false);
        setSide('front');
      } else if (backUri) {
        setDraft({ activityId, back: backUri, front: photo.uri });
        router.replace('/post/preview');
      }
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  // The front photo follows by itself, so there is no time to stage it.
  const captureRef = useRef(capture);
  useEffect(() => {
    captureRef.current = capture;
  });
  useEffect(() => {
    if (side !== 'front' || !ready) return;
    const id = setTimeout(() => void captureRef.current(), FRONT_DELAY_MS);
    return () => clearTimeout(id);
  }, [side, ready]);

  const pickTestPhotos = () => {
    if (!activityId) return;
    const base = `${SEED_PHOTO_SCHEME}dev/${eligibility?.sport ?? 'run'}/0`;
    setDraft({ activityId, back: `${base}/back`, front: `${base}/front` });
    router.replace('/post/preview');
  };

  const close = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  const header = (
    <View style={styles.header}>
      <Pressable onPress={close} hitSlop={12} accessibilityRole="button" accessibilityLabel={C.close}>
        <Ionicons name="close" size={28} color={colors.text} />
      </Pressable>
      {eligibility && !eligibility.error ? (
        <Text style={[type.label, styles.step]}>
          {C.step(side === 'back' ? 1 : 2)} · {side === 'back' ? C.back : C.front}
        </Text>
      ) : null}
    </View>
  );

  const devLink = showDevTools && dataStore.backend === 'local' ? (
    <Button label={C.devPhotos} variant="ghost" onPress={pickTestPhotos} />
  ) : null;

  // --- States before the camera ---------------------------------------
  if (!activityId || (eligibility && eligibility.error) || !eligibility || !permission) {
    const message = !activityId ? t.postFlow.errors.notFound : eligibility?.error;
    return (
      <Screen>
        {header}
        <View style={styles.center}>
          {message ? (
            <Text style={[type.bodyBold, styles.message]}>{message}</Text>
          ) : (
            <ActivityIndicator color={colors.text} />
          )}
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
          <Text style={[type.title, styles.title]}>{C.permissionTitle}</Text>
          <Text style={[type.body, styles.muted]}>
            {!hasCamera ? C.unavailable : canAsk ? C.permissionText : C.denied}
          </Text>
          <View style={styles.buttons}>
            {canAsk ? <Button label={C.allow} onPress={() => void requestPermission()} /> : null}
            {hasCamera && !canAsk && Platform.OS !== 'web' ? (
              <Button label={C.openSettings} onPress={() => void Linking.openSettings()} />
            ) : null}
            {devLink}
          </View>
        </View>
      </Screen>
    );
  }

  // --- Camera ------------------------------------------------------------
  return (
    <Screen>
      {header}
      <View style={styles.viewfinder}>
        <CameraView
          // A new view per side, so onCameraReady fires again after the switch.
          key={side}
          ref={camera}
          style={StyleSheet.absoluteFill}
          facing={side}
          mirror={side === 'front'}
          mode="picture"
          onCameraReady={() => setReady(true)}
          onMountError={() => setHasCamera(false)}
        />
        {backUri ? (
          <View style={styles.backThumb}>
            <Image source={{ uri: backUri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
          </View>
        ) : null}
        {side === 'front' && !failed ? (
          <View style={styles.cue} pointerEvents="none">
            <Text style={[type.title, styles.cueText]}>{C.hintFront}</Text>
          </View>
        ) : null}
      </View>

      <Text style={[type.body, styles.hint]}>
        {failed ? C.failed : side === 'back' ? C.hintBack : C.hintFront}
      </Text>

      <View style={styles.controls}>
        <Pressable
          onPress={() => void capture()}
          disabled={!ready || busy}
          accessibilityRole="button"
          accessibilityLabel={C.shutter}
          accessibilityState={{ disabled: !ready || busy }}
          style={({ pressed }) => [styles.shutter, (!ready || busy) && styles.shutterOff, pressed && styles.pressed]}
        >
          {busy ? <ActivityIndicator color={colors.text} /> : <View style={styles.shutterInner} />}
        </Pressable>
      </View>

      <Text style={[type.caption, styles.note]}>{C.liveOnly}</Text>
      {devLink}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
  },
  step: { color: colors.textMuted },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  message: { color: colors.text, textAlign: 'center' },
  blocked: { flex: 1, justifyContent: 'center', gap: spacing.lg },
  title: { color: colors.text },
  muted: { color: colors.textMuted },
  buttons: { gap: spacing.md, marginTop: spacing.lg },
  // Fills the free height in 3:4 (the photo's format), never wider than the screen.
  viewfinder: {
    flex: 1,
    alignSelf: 'center',
    aspectRatio: 3 / 4,
    maxWidth: '100%',
    borderRadius: radius.lg,
    overflow: 'hidden',
    backgroundColor: colors.surfaceAlt,
  },
  backThumb: {
    position: 'absolute',
    top: spacing.md,
    left: spacing.md,
    width: '28%',
    aspectRatio: 3 / 4,
    borderRadius: radius.md,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: colors.bg,
  },
  cue: { position: 'absolute', bottom: spacing.lg, left: 0, right: 0, alignItems: 'center' },
  cueText: { color: colors.text, textShadowColor: colors.overlay, textShadowRadius: 8 },
  hint: { color: colors.text, textAlign: 'center', marginTop: spacing.lg },
  controls: { alignItems: 'center', marginTop: spacing.lg },
  shutter: {
    width: 76,
    height: 76,
    borderRadius: 38,
    borderWidth: 4,
    borderColor: colors.text,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterOff: { opacity: 0.4 },
  pressed: { transform: [{ scale: 0.94 }] },
  shutterInner: { width: 60, height: 60, borderRadius: 30, backgroundColor: colors.text },
  note: { color: colors.textDim, textAlign: 'center', marginTop: spacing.lg },
});
