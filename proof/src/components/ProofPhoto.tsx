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

function Photo({ uri, front }: { uri: string; front: boolean }) {
  if (uri.startsWith(SEED_PHOTO_SCHEME)) return <Placeholder path={uri} front={front} />;
  if (!uri) return null; // file missing (e.g. browser storage cleared)
  return <Image source={{ uri }} style={StyleSheet.absoluteFill} resizeMode="cover" />;
}

/** Double photo: back camera full size, front camera as inset. Takes displayable URIs. */
export function ProofPhoto({ back, front }: { back: string; front: string }) {
  return (
    <View style={styles.back}>
      <Photo uri={back} front={false} />
      <View style={styles.front}>
        <Photo uri={front} front />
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
