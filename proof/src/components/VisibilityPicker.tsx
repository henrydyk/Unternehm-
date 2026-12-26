import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { FONT_SCALE, FontCap, Text } from '@/components/Text';
import { POST_VISIBILITIES, type PostVisibility } from '@/data/types';
import { t } from '@/i18n';
import { colors, radius, spacing, type } from '@/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

export const VISIBILITY_ICONS: Record<PostVisibility, IconName> = {
  public: 'globe-outline',
  friends: 'people-outline',
  private: 'lock-closed-outline',
};

interface VisibilityPickerProps {
  value: PostVisibility;
  onChange: (visibility: PostVisibility) => void;
  disabled?: boolean;
}

/** Öffentlich / Freunde / Nur ich as three segments, with one line on what the choice means. */
export function VisibilityPicker({ value, onChange, disabled = false }: VisibilityPickerProps) {
  return (
    <FontCap max={FONT_SCALE.tight}>
      <View style={styles.root}>
        <View style={styles.segments} accessibilityRole="radiogroup">
          {POST_VISIBILITIES.map((option) => {
            const selected = option === value;
            const color = selected ? colors.onPrimary : colors.text;
            return (
              <Pressable
                key={option}
                onPress={() => onChange(option)}
                disabled={disabled}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected, disabled }}
                accessibilityLabel={t.visibility.options[option]}
                testID={`visibility-${option}`}
                style={({ pressed }) => [
                  styles.segment,
                  selected && styles.selected,
                  pressed && !selected && styles.pressed,
                  disabled && styles.disabled,
                ]}
              >
                <Ionicons name={VISIBILITY_ICONS[option]} size={17} color={color} />
                <Text style={[type.caption, { color }]} numberOfLines={1}>
                  {t.visibility.options[option]}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <Text style={[type.caption, styles.hint]}>{t.visibility.hints[value]}</Text>
      </View>
    </FontCap>
  );
}

/** Small icon + label, e.g. next to the time of an own post. */
export function VisibilityTag({ visibility }: { visibility: PostVisibility }) {
  return (
    <FontCap max={FONT_SCALE.tight}>
      <View style={styles.tag} accessibilityLabel={t.visibility.a11y(t.visibility.options[visibility])}>
        <Ionicons name={VISIBILITY_ICONS[visibility]} size={12} color={colors.textMuted} />
        <Text style={[type.caption, styles.tagText]}>{t.visibility.options[visibility]}</Text>
      </View>
    </FontCap>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.sm },
  segments: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    padding: 4,
    gap: 4,
  },
  segment: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 40,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
  },
  selected: { backgroundColor: colors.primary },
  pressed: { backgroundColor: colors.surfaceAlt },
  disabled: { opacity: 0.5 },
  hint: { color: colors.textMuted },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  tagText: { color: colors.textMuted },
});
