import Ionicons from '@expo/vector-icons/Ionicons';
import type { ReactNode } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';

import { SEED_PHOTO_SCHEME } from '@/data/seed';
import { SPORTS, type Sport } from '@/data/types';
import { t } from '@/i18n';
import { colors, radius, spacing, type } from '@/theme';

import { SEED_PHOTOS } from './seedPhotos';

/** Seed paths look like `seed://<user>/<sport>/<n>/back`. */
function parseSeedPath(path: string): { sport: Sport; variant: number } {
  const [, sportPart, n] = path.slice(SEED_PHOTO_SCHEME.length).split('/');
  const sport = (SPORTS as readonly string[]).includes(sportPart ?? '') ? (sportPart as Sport) : 'run';
  return { sport, variant: Number(n) || 0 };
}

const isSeed = (uri: string) => uri.startsWith(SEED_PHOTO_SCHEME);

function Photo({ uri, front }: { uri: string; front: boolean }) {
  if (isSeed(uri)) {
    const { sport, variant } = parseSeedPath(uri);
    const photos = SEED_PHOTOS[sport];
    const source = front ? photos.front : photos.back[variant % photos.back.length];
    return (
      <>
        <Image source={source} style={styles.fill} resizeMode="cover" />
        {front ? (
          <View style={[StyleSheet.absoluteFill, styles.center]}>
            <Ionicons name="person" size={34} color="rgba(255,255,255,0.6)" />
          </View>
        ) : null}
      </>
    );
  }
  if (!uri) return null; // file missing (e.g. browser storage cleared)
  return <Image source={{ uri }} style={styles.fill} resizeMode="cover" />;
}

interface ProofPhotoProps {
  back: string;
  front: string;
  /** Small grid tile: no "example photo" label. */
  thumb?: boolean;
  /** Width / height of the back photo; default 3:4 like the camera. */
  aspectRatio?: number;
  /** Drawn on top of the back photo, e.g. the "Verifiziert" badge. */
  children?: ReactNode;
}

/** Double photo: back camera full size, front camera as inset. Takes displayable URIs. */
export function ProofPhoto({ back, front, thumb = false, aspectRatio, children }: ProofPhotoProps) {
  return (
    <View style={[styles.back, thumb && styles.backThumb, aspectRatio ? { aspectRatio } : null]}>
      <Photo uri={back} front={false} />
      <View style={[styles.front, thumb && styles.frontThumb]}>
        <Photo uri={front} front />
      </View>
      {isSeed(back) && !thumb ? (
        <View style={styles.example}>
          <Text style={[type.caption, styles.exampleText]}>{t.post.photoPlaceholder}</Text>
        </View>
      ) : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  back: {
    aspectRatio: 3 / 4,
    width: '100%',
    borderRadius: radius.lg,
    overflow: 'hidden',
    backgroundColor: colors.surfaceAlt,
  },
  backThumb: { borderRadius: radius.md },
  front: {
    position: 'absolute',
    top: spacing.md,
    left: spacing.md,
    width: '30%',
    aspectRatio: 3 / 4,
    borderRadius: radius.md,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: colors.bg,
    backgroundColor: colors.surface,
  },
  frontThumb: { top: spacing.sm, left: spacing.sm, borderRadius: radius.sm, borderWidth: 1.5 },
  // Explicit size: otherwise a bundled image keeps its own pixel size on web.
  fill: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' },
  center: { alignItems: 'center', justifyContent: 'center' },
  example: {
    position: 'absolute',
    left: spacing.md,
    bottom: spacing.md,
    backgroundColor: colors.overlay,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 3,
  },
  exampleText: { color: colors.textMuted },
});
