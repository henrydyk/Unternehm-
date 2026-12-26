import Ionicons from '@expo/vector-icons/Ionicons';
import { forwardRef, type ComponentRef } from 'react';
import { StyleSheet, View } from 'react-native';

import { FONT_SCALE, FontCap, Text } from '@/components/Text';
import { SPORTS } from '@/data/types';
import { t } from '@/i18n';
import { formatOneDecimal, type MonthRecap } from '@/lib/recap';
import { colors, radius } from '@/theme';

import { Photo } from './ProofPhoto';
import { SportIcon } from './SportIcon';
import { STORY_ASPECT } from './StoryCard';

/** Designed at 360 × 640 (9:16) and scaled to `width`, like the story card. */
const BASE_WIDTH = 360;
const COLUMNS = 4;
const MAX_PHOTOS = 12;

interface RecapCardProps {
  recap: MonthRecap;
  username: string;
  width: number;
}

/**
 * A month of proofs as a 9:16 story image: photo collage, totals and sports.
 * No routes and no "Nur ich" photos: a story is public.
 */
export const RecapCard = forwardRef<ComponentRef<typeof View>, RecapCardProps>(function RecapCard(
  { recap, username, width },
  ref,
) {
  const s = width / BASE_WIDTH;
  const px = (n: number) => Math.round(n * s * 10) / 10;
  const [year, m] = recap.month.split('-').map(Number) as [number, number];
  const monthName = t.calendar.months[m - 1] ?? '';
  const shown = recap.photos.slice(0, MAX_PHOTOS);
  const hidden = recap.photos.length - shown.length;
  const gap = px(4);
  const tileWidth = (width - px(24) * 2 - gap * (COLUMNS - 1)) / COLUMNS;
  const stats = [
    { value: String(recap.proofs), label: t.recap.proofs },
    { value: String(recap.days), label: t.recap.days },
    { value: formatOneDecimal(recap.distanceM / 1000), label: t.recap.km },
    { value: formatOneDecimal(recap.durationS / 3600), label: t.recap.hours },
  ];

  return (
    <FontCap max={FONT_SCALE.fixed}>
      <View
        ref={ref}
        collapsable={false}
        style={[styles.card, { width, height: width / STORY_ASPECT, padding: px(24), borderRadius: px(radius.xl) }]}
        testID="recap-card"
      >
        <View style={styles.row}>
          <Text style={[styles.logo, { fontSize: px(22), letterSpacing: px(3) }]}>{t.app.name.toUpperCase()}</Text>
          <Text style={[styles.muted, { fontSize: px(13) }]}>
            {monthName} {year}
          </Text>
        </View>

        <Text
          style={[styles.heading, { fontSize: px(34), lineHeight: px(40), marginTop: px(18), letterSpacing: px(-1) }]}
        >
          {t.recap.heading(monthName)}
        </Text>

        <View style={[styles.grid, { gap, marginTop: px(16) }]}>
          {shown.map((item, i) => (
            <View
              key={item.post.id}
              style={[styles.tile, { width: tileWidth, height: tileWidth * (4 / 3), borderRadius: px(8) }]}
            >
              <Photo uri={item.photos.back} front={false} />
              {i === shown.length - 1 && hidden > 0 ? (
                <View style={styles.moreTile}>
                  <Text style={[styles.moreText, { fontSize: px(18) }]}>+{hidden}</Text>
                </View>
              ) : null}
            </View>
          ))}
          {shown.length === 0 ? (
            <View style={[styles.noPhotos, { height: tileWidth * (4 / 3), borderRadius: px(8) }]}>
              <Ionicons name="lock-closed-outline" size={px(20)} color={colors.textDim} />
            </View>
          ) : null}
        </View>

        <View style={[styles.stats, { marginTop: 'auto', gap: px(10) }]}>
          {stats.map((stat) => (
            <View key={stat.label} style={[styles.stat, { padding: px(12), borderRadius: px(12) }]}>
              <Text style={[styles.value, { fontSize: px(30), lineHeight: px(34), letterSpacing: px(-1) }]}>
                {stat.value}
              </Text>
              <Text style={[styles.muted, { fontSize: px(12) }]}>{stat.label}</Text>
            </View>
          ))}
        </View>

        <View style={[styles.row, { marginTop: px(14) }]}>
          <View style={[styles.sports, { gap: px(12) }]}>
            {SPORTS.filter((sport) => recap.bySport[sport] > 0).map((sport) => (
              <View key={sport} style={[styles.sports, { gap: px(4) }]}>
                <SportIcon sport={sport} size={px(16)} />
                <Text style={[styles.sportCount, { fontSize: px(14) }]}>{recap.bySport[sport]}</Text>
              </View>
            ))}
          </View>
          <Text style={[styles.name, { fontSize: px(14) }]}>@{username}</Text>
        </View>
        <Text style={[styles.claim, { fontSize: px(11), marginTop: px(6) }]}>{t.share.claim}</Text>
      </View>
    </FontCap>
  );
});

const styles = StyleSheet.create({
  card: { backgroundColor: colors.bg, overflow: 'hidden', borderWidth: 1, borderColor: colors.border },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  logo: { color: colors.accent, fontWeight: '900' },
  muted: { color: colors.textMuted, fontWeight: '700' },
  heading: { color: colors.text, fontWeight: '900' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  tile: { overflow: 'hidden', backgroundColor: colors.surfaceAlt },
  moreTile: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  moreText: { color: colors.text, fontWeight: '900' },
  noPhotos: { flex: 1, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  stats: { flexDirection: 'row', flexWrap: 'wrap' },
  stat: { flexBasis: '45%', flexGrow: 1, backgroundColor: colors.surface },
  value: { color: colors.text, fontWeight: '900', fontVariant: ['tabular-nums'] },
  sports: { flexDirection: 'row', alignItems: 'center' },
  sportCount: { color: colors.text, fontWeight: '800' },
  name: { color: colors.text, fontWeight: '700' },
  claim: { color: colors.textMuted, fontWeight: '600' },
});
