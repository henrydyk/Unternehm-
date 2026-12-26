import { Pressable, StyleSheet, View } from 'react-native';

import { FONT_SCALE, FontCap, Text } from '@/components/Text';
import type { LiveReactionItem } from '@/data/types';
import { t } from '@/i18n';
import { colors, spacing, type } from '@/theme';

import { Photo } from './ProofPhoto';

const SHOWN = 4;

/** Round selfie, like a small avatar. */
export function LiveBubble({ item, size = 30 }: { item: LiveReactionItem; size?: number }) {
  return (
    <FontCap max={FONT_SCALE.tight}>
      <View style={[styles.bubble, { width: size, height: size, borderRadius: size / 2 }]}>
        <Photo uri={item.photoUrl} front />
      </View>
    </FontCap>
  );
}

/** Overlapping selfies and the count under a post; tapping opens all of them. */
export function LiveReactionStrip({ items, onPress }: { items: LiveReactionItem[]; onPress: () => void }) {
  if (items.length === 0) return null;
  return (
    <FontCap max={FONT_SCALE.tight}>
      <Pressable
        onPress={onPress}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel={t.live.count(items.length)}
        testID="post-live-reactions"
        style={({ pressed }) => [styles.strip, pressed && styles.pressed]}
      >
        <View style={styles.stack}>
          {items.slice(0, SHOWN).map((item, i) => (
            <View key={item.user.id} style={[styles.stacked, i > 0 && styles.overlap]}>
              <LiveBubble item={item} />
            </View>
          ))}
        </View>
        <Text style={[type.caption, styles.count]}>{t.live.count(items.length)}</Text>
      </Pressable>
    </FontCap>
  );
}

const styles = StyleSheet.create({
  bubble: { overflow: 'hidden', backgroundColor: colors.surfaceAlt, borderWidth: 2, borderColor: colors.bg },
  strip: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, alignSelf: 'flex-start' },
  stack: { flexDirection: 'row' },
  stacked: {},
  overlap: { marginLeft: -10 },
  count: { color: colors.text, fontWeight: '700' },
  pressed: { opacity: 0.6 },
});
