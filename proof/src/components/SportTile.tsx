import * as Haptics from 'expo-haptics';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import type { Sport } from '@/data/types';
import { t } from '@/i18n';
import { colors, radius, spacing, type } from '@/theme';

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
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={t.sportsLong[sport]}
      onPress={() => {
        if (Platform.OS !== 'web') void Haptics.selectionAsync();
        onPress();
      }}
      style={({ pressed }) => [styles.tile, selected && styles.selected, pressed && styles.pressed]}
    >
      <View style={styles.icon}>
        <SportIcon sport={sport} size={30} color={colors.text} />
      </View>
      <View>
        <Text style={[type.heading, styles.name]} numberOfLines={1}>
          {t.sportsTile[sport]}
        </Text>
        {note ? <Text style={[type.caption, styles.note]}>{note}</Text> : null}
      </View>
      {selected ? (
        <View style={styles.check}>
          <Ionicons name="checkmark" size={16} color={colors.onPrimary} />
        </View>
      ) : null}
    </Pressable>
  );
}

/** Fills the last row of a two-column grid, so an odd last tile keeps its size. */
export function TileSpacer({ count }: { count: number }) {
  return count % 2 === 1 ? <View style={styles.spacer} /> : null;
}

const styles = StyleSheet.create({
  spacer: { flexBasis: '47%', flexGrow: 1 },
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
  selected: { borderColor: colors.primary },
  pressed: { transform: [{ scale: 0.97 }] },
  icon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceAlt,
  },
  name: { color: colors.text },
  note: { color: colors.textMuted, marginTop: 2 },
  check: {
    position: 'absolute',
    top: spacing.md,
    right: spacing.md,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
