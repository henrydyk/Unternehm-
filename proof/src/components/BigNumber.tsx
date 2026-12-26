import { StyleSheet, View } from 'react-native';

import { FONT_SCALE, FontCap, Text } from '@/components/Text';
import { colors, spacing, type } from '@/theme';

interface BigNumberProps {
  value: string | number;
  unit?: string;
  label?: string;
  size?: 'hero' | 'display' | 'number' | 'numberSm';
  color?: string;
  align?: 'left' | 'center';
}

/** The core visual of Proof: a huge number, a tiny unit, an even tinier label. */
export function BigNumber({ value, unit, label, size = 'number', color = colors.text, align = 'left' }: BigNumberProps) {
  return (
    <FontCap max={FONT_SCALE.tight}>
      <View style={[styles.wrap, align === 'center' && styles.center]}>
        <View style={styles.row}>
          <Text style={[type[size], { color }]} numberOfLines={1} adjustsFontSizeToFit>
            {value}
          </Text>
          {unit ? <Text style={[type.caption, styles.unit]}>{unit}</Text> : null}
        </View>
        {label ? <Text style={[type.label, styles.label]}>{label}</Text> : null}
      </View>
    </FontCap>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 2 },
  center: { alignItems: 'center' },
  row: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.xs },
  unit: { color: colors.textMuted },
  label: { color: colors.textMuted },
});
