import * as Haptics from 'expo-haptics';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { FONT_SCALE, FontCap, Text } from '@/components/Text';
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
  /** Low tile with the icon beside the name, so all sports fit on one screen. */
  compact?: boolean;
}

/** Big square tile, two per row. */
export function SportTile({ sport, selected = false, onPress, note, compact = false }: SportTileProps) {
  return (
    <FontCap max={FONT_SCALE.tight}>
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
          compact && styles.compact,
          selected && styles.selected,
          pressed && styles.pressed,
        ]}
      >
        <View style={[styles.icon, compact && styles.iconCompact]}>
          <SportIcon sport={sport} size={compact ? 18 : 30} color={colors.text} />
          {selected && compact ? (
            <View style={styles.checkCompact}>
              <Ionicons name="checkmark" size={12} color={colors.onPrimary} />
            </View>
          ) : null}
        </View>
        <View style={compact && styles.nameCompact}>
          <Text
            style={[compact ? [type.bodyBold, styles.nameSmall] : type.heading, styles.name]}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.75}
          >
            {t.sportsTile[sport]}
          </Text>
          {note ? <Text style={[type.caption, styles.note]}>{note}</Text> : null}
        </View>
        {selected && !compact ? (
          <View style={styles.check}>
            <Ionicons name="checkmark" size={16} color={colors.onPrimary} />
          </View>
        ) : null}
      </Pressable>
    </FontCap>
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
  compact: {
    aspectRatio: undefined,
    height: 68,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: spacing.sm,
    paddingVertical: 0,
    paddingHorizontal: spacing.sm,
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
  iconCompact: { width: 32, height: 32, borderRadius: 16 },
  name: { color: colors.text },
  // "Schwimmen" fits a two-column tile down to a 375-point-wide phone.
  nameSmall: { fontSize: 15 },
  nameCompact: { flex: 1, minWidth: 0 },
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
  // Vertically centred in the 68 px tile (64 inside the border).
  // A small badge on the icon, so the name keeps the whole width.
  checkCompact: {
    position: 'absolute',
    top: -4,
    right: -4,
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: colors.surface,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
