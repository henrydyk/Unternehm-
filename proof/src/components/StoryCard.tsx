import Ionicons from '@expo/vector-icons/Ionicons';
import { forwardRef, type ComponentRef } from 'react';
import { StyleSheet, View } from 'react-native';

import { FONT_SCALE, FontCap, Text } from '@/components/Text';
import type { FeedItem } from '@/data/types';
import { t } from '@/i18n';
import { formatDayMonth } from '@/lib/format';
import { colors, radius } from '@/theme';
import { berlinDate } from '@/verification/time';

import { ProofBadge } from './ProofBadge';
import { ProofPhoto } from './ProofPhoto';
import { SportIcon } from './SportIcon';
import { statsFor } from './StatCard';

/** Designed at 360 × 640 (9:16) and scaled to `width`. */
const BASE_WIDTH = 360;
export const STORY_ASPECT = 9 / 16;

interface StoryCardProps {
  item: FeedItem;
  /** Current streak of the author; hidden at 0. */
  streak: number;
  width: number;
}

/**
 * A proof as a 9:16 story image: double photo, the main numbers, "Verifiziert",
 * name and streak. No route: a story is public, the map stays in the app.
 */
export const StoryCard = forwardRef<ComponentRef<typeof View>, StoryCardProps>(function StoryCard(
  { item, streak, width },
  ref,
) {
  const s = width / BASE_WIDTH;
  const px = (n: number) => Math.round(n * s * 10) / 10;
  const [main, ...rest] = statsFor(item.activity);
  const sport = item.activity.sport;
  const day = formatDayMonth(berlinDate(new Date(item.post.createdAt)));

  return (
    <FontCap max={FONT_SCALE.fixed}>
      <View
        ref={ref}
        collapsable={false}
        style={[
          styles.card,
          {
            width,
            height: width / STORY_ASPECT,
            padding: px(24),
            borderRadius: px(radius.xl),
          },
        ]}
      >
        <View style={styles.row}>
          <Text style={[styles.logo, { fontSize: px(24), letterSpacing: px(3) }]}>{t.app.name.toUpperCase()}</Text>
          {streak > 0 ? (
            <View style={[styles.row, { gap: px(4) }]}>
              <Ionicons name="flame" size={px(22)} color={colors.accent} />
              <Text style={[styles.streak, { fontSize: px(22) }]}>{streak}</Text>
            </View>
          ) : null}
        </View>

        <View style={{ marginTop: px(14) }}>
          <ProofPhoto back={item.photos.back} front={item.photos.front} aspectRatio={4 / 5}>
            <View style={[styles.badge, { top: px(12), right: px(12) }]}>
              <ProofBadge />
            </View>
          </ProofPhoto>
        </View>

        <View style={[styles.row, styles.sportRow, { marginTop: px(16), gap: px(6) }]}>
          <SportIcon sport={sport} size={px(16)} />
          <Text
            style={[
              styles.label,
              {
                color: colors.text,
                fontSize: px(12),
                letterSpacing: px(1.4),
              },
            ]}
          >
            {t.sports[sport]} · {day}
          </Text>
          {item.post.records.length > 0 ? (
            <View style={[styles.row, { marginLeft: 'auto', gap: px(4) }]}>
              <Ionicons name="trophy" size={px(13)} color={colors.record} />
              <Text style={[styles.label, { color: colors.record, fontSize: px(11), letterSpacing: px(1) }]}>
                {t.records.story}
              </Text>
            </View>
          ) : null}
        </View>
        {main ? (
          <Text style={[styles.main, { fontSize: px(48), lineHeight: px(54), letterSpacing: px(-2) }]}>
            {main.value}
            {main.unit ? <Text style={[styles.unit, { fontSize: px(24) }]}> {main.unit}</Text> : null}
          </Text>
        ) : null}
        {rest.length > 0 ? (
          <Text style={[styles.rest, { fontSize: px(17) }]}>
            {rest.map((r) => `${r.value}${r.unit ? ` ${r.unit}` : ''}`).join('  ·  ')}
          </Text>
        ) : null}

        <View style={[styles.row, styles.footer]}>
          <Text style={[styles.name, { fontSize: px(15) }]}>@{item.author.username}</Text>
          <Text style={[styles.claim, { fontSize: px(12) }]}>{t.share.claim}</Text>
        </View>
      </View>
    </FontCap>
  );
});

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.bg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sportRow: { justifyContent: 'flex-start' },
  logo: { color: colors.accent, fontWeight: '900' },
  streak: {
    color: colors.text,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  badge: { position: 'absolute' },
  label: { fontWeight: '800', textTransform: 'uppercase' },
  main: {
    color: colors.text,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  unit: { color: colors.textMuted, fontWeight: '800', letterSpacing: 0 },
  rest: {
    color: colors.text,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  footer: { marginTop: 'auto' },
  name: { color: colors.text, fontWeight: '700' },
  claim: { color: colors.textMuted, fontWeight: '600' },
});
