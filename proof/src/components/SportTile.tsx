import * as Haptics from 'expo-haptics';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import type { Sport } from '@/data/types';
import { t } from '@/i18n';
import { colors, radius, spacing, sportColors, type } from '@/theme';

import { SportIcon } from './SportIcon';

interface SportTileProps {
  sport: Sport;
  selected?: boolean;
  onPress: () => void;
  /** Small text under the name, e.g. "Kommt in Schritt 1". */
  note?: string;
}

/** Big square tile, two per row. */
export function SportTile({ sport, selected = false, onPress, note }: SportTileProps) {
  const tint = sportColors[sport];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={t.sportsLong[sport]}
      onPress={() => {
        if (Platform.OS !== 'web') void Haptics.selectionAsync();
        onPress();
      }}
      style={({ pressed }) => [
        styles.tile,
        selected && { borderColor: tint, backgroundColor: `${tint}1F` },
        pressed && styles.pressed,
      ]}
    >
      <View style={[styles.icon, { backgroundColor: `${tint}1F` }]}>
        <SportIcon sport={sport} size={30} />
      </View>
      <View>
        <Text style={[type.heading, styles.name]} numberOfLines={1}>
          {t.sportsTile[sport]}
        </Text>
        {note ? <Text style={[type.caption, styles.note]}>{note}</Text> : null}
      </View>
      {selected ? (
        <View style={[styles.check, { backgroundColor: tint }]}>
          <Ionicons name="checkmark" size={16} color={colors.bg} />
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: {
    flexBasis: '47%',
    flexGrow: 1,
    aspectRatio: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 2,
    borderColor: colors.surface,
    padding: spacing.lg,
    justifyContent: 'space-between',
  },
  pressed: { transform: [{ scale: 0.97 }] },
  icon: { width: 52, height: 52, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  name: { color: colors.text },
  note: { color: colors.textMuted, marginTop: 2 },
  check: {
    position: 'absolute',
    top: spacing.md,
    right: spacing.md,
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
