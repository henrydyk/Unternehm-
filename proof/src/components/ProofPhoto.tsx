import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { useState, type ReactNode } from 'react';
import { Image, Platform, Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/Text';
import { SEED_PHOTO_SCHEME } from '@/data/seed';
import { SPORTS, type Sport } from '@/data/types';
import { t } from '@/i18n';
import { colors, radius, spacing } from '@/theme';

import { SEED_PHOTOS } from './seedPhotos';

/** Seed paths look like `seed://<user>/<sport>/<n>/back`. */
function parseSeedPath(path: string): { sport: Sport; variant: number } {
  const [, sportPart, n] = path.slice(SEED_PHOTO_SCHEME.length).split('/');
  const sport = (SPORTS as readonly string[]).includes(sportPart ?? '') ? (sportPart as Sport) : 'run';
  return { sport, variant: Number(n) || 0 };
}

const isSeed = (uri: string) => uri.startsWith(SEED_PHOTO_SCHEME);

/** One photo of a proof (seed or real), filling its parent. Also the calendar thumbnails. */
export function Photo({ uri, front, blur = 0 }: { uri: string; front: boolean; blur?: number }) {
  const blurRadius = blur > 0 ? blur : undefined;
  if (isSeed(uri)) {
    const { sport, variant } = parseSeedPath(uri);
    const photos = SEED_PHOTOS[sport];
    const source = front ? photos.front : photos.back[variant % photos.back.length];
    return (
      <>
        <Image source={source} style={styles.fill} resizeMode="cover" blurRadius={blurRadius} />
        {front && !blur ? (
          <View style={[StyleSheet.absoluteFill, styles.center]}>
            <Ionicons name="person" size={34} color="rgba(255,255,255,0.6)" />
          </View>
        ) : null}
      </>
    );
  }
  if (!uri) return null; // file missing (e.g. browser storage cleared)
  return <Image source={{ uri }} style={styles.fill} resizeMode="cover" blurRadius={blurRadius} />;
}

interface ProofPhotoProps {
  back: string;
  front: string;
  /** Small grid tile: no "example photo" label. */
  thumb?: boolean;
  /** Width / height of the back photo; default 3:4 like the camera. */
  aspectRatio?: number;
  /** Tapping the photo swaps big and small (feed, preview). */
  swappable?: boolean;
  /** "Erst Proof, dann Feed": blurred, not swappable. */
  locked?: boolean;
  /** Drawn on top of the big photo, e.g. the "Verifiziert" badge. */
  children?: ReactNode;
}

/** Double photo: one camera full size, the other as inset. Takes displayable URIs. */
export function ProofPhoto({
  back,
  front,
  thumb = false,
  aspectRatio,
  swappable = false,
  locked = false,
  children,
}: ProofPhotoProps) {
  const [swapped, setSwapped] = useState(false);
  const big = swapped ? { uri: front, front: true } : { uri: back, front: false };
  const small = swapped ? { uri: back, front: false } : { uri: front, front: true };
  const frame = [styles.back, thumb && styles.backThumb, aspectRatio ? { aspectRatio } : null];
  const blur = locked ? (thumb ? 12 : 28) : 0;
  const content = (
    <>
      <Photo uri={big.uri} front={big.front} blur={blur} />
      <View style={[styles.front, thumb && styles.frontThumb]}>
        <Photo uri={small.uri} front={small.front} blur={blur} />
      </View>
      {isSeed(back) && !thumb && !locked ? (
        <View style={styles.example} pointerEvents="none">
          <Text style={styles.exampleText}>{t.post.photoPlaceholder}</Text>
        </View>
      ) : null}
      {children}
    </>
  );
  if (!swappable || locked) return <View style={frame}>{content}</View>;
  return (
    <Pressable
      style={frame}
      onPress={() => {
        if (Platform.OS !== 'web') void Haptics.selectionAsync();
        setSwapped((s) => !s);
      }}
      accessibilityRole="button"
      accessibilityLabel={t.post.swapPhotos}
      testID="photo-swap"
    >
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  back: {
    aspectRatio: 3 / 4,
    width: '100%',
    borderRadius: radius.lg - 2,
    overflow: 'hidden',
    backgroundColor: colors.surfaceAlt,
  },
  backThumb: { borderRadius: radius.sm + 2 },
  front: {
    position: 'absolute',
    top: spacing.md,
    left: spacing.md,
    width: '31%',
    aspectRatio: 3 / 4,
    borderRadius: radius.md,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: colors.bg,
    backgroundColor: colors.surface,
  },
  frontThumb: { top: 6, left: 6, width: '34%', borderRadius: 6, borderWidth: 1.5 },
  // Explicit size: otherwise a bundled image keeps its own pixel size on web.
  fill: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' },
  center: { alignItems: 'center', justifyContent: 'center' },
  // Under the inset, out of the way of the stats at the bottom.
  example: {
    position: 'absolute',
    left: spacing.md,
    top: '47%',
    backgroundColor: colors.scrim,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  exampleText: { color: 'rgba(255,255,255,0.7)', fontSize: 11, lineHeight: 14, fontWeight: '600' },
});
