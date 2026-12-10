import { StyleSheet, Text, View } from 'react-native';

import { colors } from '@/theme';

const PALETTE = ['#FF6B35', '#3DA5FF', '#B36BFF', '#3DDC84', '#FFB020', '#FF4F8B'];

function hash(value: string): number {
  let h = 0;
  for (let i = 0; i < value.length; i++) h = (h * 31 + value.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/** No profile photos in the MVP: initial on a color derived from the username. */
export function Avatar({ username, size = 40 }: { username: string; size?: number }) {
  const bg = PALETTE[hash(username) % PALETTE.length];
  return (
    <View style={[styles.circle, { width: size, height: size, borderRadius: size / 2, backgroundColor: bg }]}>
      <Text style={[styles.initial, { fontSize: size * 0.45 }]}>{username.charAt(0).toUpperCase()}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  circle: { alignItems: 'center', justifyContent: 'center' },
  initial: { color: colors.bg, fontWeight: '900' },
});
