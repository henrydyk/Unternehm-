import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Image, StyleSheet, Text, View } from 'react-native';

import { SEED_PHOTO_SCHEME } from '@/data/seed';
import { SPORTS, type Sport } from '@/data/types';
import { t } from '@/i18n';
import { colors, radius, spacing, sportColors, type } from '@/theme';

import { SportIcon } from './SportIcon';

function sportFromSeedPath(path: string): Sport {
  const part = path.slice(SEED_PHOTO_SCHEME.length).split('/')[1];
  return (SPORTS as readonly string[]).includes(part ?? '') ? (part as Sport) : 'run';
}

function Placeholder({ path, front }: { path: string; front: boolean }) {
  const sport = sportFromSeedPath(path);
  const tint = sportColors[sport];
  return (
    <View style={[StyleSheet.absoluteFill, styles.placeholder, { backgroundColor: `${tint}26` }]}>
      {front ? (
        <MaterialCommunityIcons name="account" size={40} color={tint} />
      ) : (
        <>
          <SportIcon sport={sport} size={96} color={tint} />
          <Text style={[type.label, styles.placeholderText]}>{t.post.photoPlaceholder}</Text>
        </>
      )}
    </View>
  );
}

function Photo({ path, front }: { path: string; front: boolean }) {
  if (path.startsWith(SEED_PHOTO_SCHEME)) return <Placeholder path={path} front={front} />;
  return <Image source={{ uri: path }} style={StyleSheet.absoluteFill} resizeMode="cover" />;
}

/** BeReal-style double photo: back camera full, front camera as inset. */
export function ProofPhoto({ backPath, frontPath }: { backPath: string; frontPath: string }) {
  return (
    <View style={styles.back}>
      <Photo path={backPath} front={false} />
      <View style={styles.front}>
        <Photo path={frontPath} front />
      </View>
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
  placeholder: { alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
  placeholderText: { color: colors.textMuted },
});
