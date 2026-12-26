import { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';

import { FONT_SCALE, FontCap, Text } from '@/components/Text';
import { colors } from '@/theme';

interface AvatarProps {
  username: string;
  /** Profile picture (me and friends); without one, or if it fails to load, the initial. */
  uri?: string | null;
  size?: number;
}

/** Round profile picture, or the initial, white on a dark circle. */
export function Avatar({ username, uri, size = 40 }: AvatarProps) {
  const [failed, setFailed] = useState<string | null>(null);
  const showPhoto = !!uri && failed !== uri;
  return (
    <FontCap max={FONT_SCALE.tight}>
      <View style={[styles.circle, { width: size, height: size, borderRadius: size / 2 }]}>
        {showPhoto ? (
          <Image
            source={{ uri }}
            style={styles.photo}
            resizeMode="cover"
            onError={() => setFailed(uri)}
            accessibilityIgnoresInvertColors
          />
        ) : (
          <Text style={[styles.initial, { fontSize: size * 0.42 }]}>{username.charAt(0).toUpperCase()}</Text>
        )}
      </View>
    </FontCap>
  );
}

const styles = StyleSheet.create({
  circle: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  photo: { width: '100%', height: '100%' },
  initial: { fontWeight: '800', color: colors.text },
});
