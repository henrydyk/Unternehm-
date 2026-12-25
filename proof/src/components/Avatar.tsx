import { StyleSheet, Text, View } from 'react-native';

import { colors } from '@/theme';

/** No profile photos in the MVP: the initial, white on a dark circle. */
export function Avatar({ username, size = 40 }: { username: string; size?: number }) {
  return (
    <View style={[styles.circle, { width: size, height: size, borderRadius: size / 2 }]}>
      <Text style={[styles.initial, { fontSize: size * 0.42 }]}>{username.charAt(0).toUpperCase()}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  circle: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  initial: { fontWeight: '800', color: colors.text },
});
