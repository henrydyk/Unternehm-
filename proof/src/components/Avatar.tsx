import { StyleSheet, Text, View } from 'react-native';

import { colors } from '@/theme';

// Calm tones that read well on the dark background (no pink).
const PALETTE = ['#FF6B35', '#3DA5FF', '#B36BFF', '#3DDC84', '#FFB020', '#2DD4BF'];

function hash(value: string): number {
  let h = 0;
  for (let i = 0; i < value.length; i++) h = (h * 31 + value.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/** No profile photos in the MVP: the initial in a color derived from the username, on a tinted circle. */
export function Avatar({ username, size = 40 }: { username: string; size?: number }) {
  const tint = PALETTE[hash(username) % PALETTE.length];
  return (
    <View
      style={[
        styles.circle,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: `${tint}26`, borderColor: `${tint}59` },
      ]}
    >
      <Text style={[styles.initial, { fontSize: size * 0.42, color: tint }]}>{username.charAt(0).toUpperCase()}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  circle: { alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, backgroundColor: colors.surface },
  initial: { fontWeight: '900' },
});
