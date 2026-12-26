import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { FONT_SCALE, FontCap, Text } from '@/components/Text';
import type { FeedItem } from '@/data/types';
import { t } from '@/i18n';
import { addMonths, CALENDAR_MONTHS, countProofDaysInMonth, monthOf, monthWeeks, type MonthDay } from '@/lib/calendar';
import { useProofLock } from '@/hooks/useProofLock';
import { formatLongDate } from '@/lib/format';
import { colors, radius, spacing, type } from '@/theme';

import { Pill } from './Pill';
import { Photo } from './ProofPhoto';

interface ProofCalendarProps {
  /** Berlin days with a proof (also ones whose post I cannot see). */
  days: readonly string[];
  /** Posts I can see, per Berlin day: their photo fills the day. */
  posts: ReadonlyMap<string, readonly FeedItem[]>;
  today: string;
  onPressDay: (date: string) => void;
  /** Own calendar: a button to share the shown month as a story image. */
  onShareMonth?: (month: string) => void;
}

/**
 * One month at a time, Monday first. A day with a proof shows its photo;
 * tapping it opens that day's posts. A proof whose post I cannot see (e.g. a
 * friend's "Nur ich") is a volt square without a photo.
 */
export function ProofCalendar({ days, posts, today, onPressDay, onShareMonth }: ProofCalendarProps) {
  const current = monthOf(today);
  const oldest = addMonths(current, -(CALENDAR_MONTHS - 1));
  const [month, setMonth] = useState(current);
  const proofDays = new Set(days);
  const count = countProofDaysInMonth(month, today, days);
  const [year, m] = month.split('-').map(Number) as [number, number];

  return (
    <FontCap max={FONT_SCALE.tight}>
      <View style={styles.card} testID="proof-calendar">
        <View style={styles.header}>
          <Arrow
            icon="chevron-back"
            label={t.calendar.previous}
            disabled={month <= oldest}
            onPress={() => setMonth(addMonths(month, -1))}
          />
          <View style={styles.title}>
            <Text style={[type.section, styles.text]} accessibilityRole="header">
              {t.calendar.months[m - 1]} {year}
            </Text>
            <Text style={[type.caption, styles.muted]}>{t.calendar.days(count)}</Text>
          </View>
          <Arrow
            icon="chevron-forward"
            label={t.calendar.next}
            disabled={month >= current}
            onPress={() => setMonth(addMonths(month, 1))}
          />
        </View>

        <View style={styles.row}>
          {t.calendar.weekdays.map((d) => (
            <Text key={d} style={[styles.weekday, styles.cell]}>
              {d}
            </Text>
          ))}
        </View>
        {monthWeeks(month, today).map((week, w) => (
          <View key={w} style={styles.row}>
            {week.map((day, d) =>
              day ? (
                <Day
                  key={day.date}
                  day={day}
                  items={posts.get(day.date)}
                  proof={proofDays.has(day.date)}
                  onPress={onPressDay}
                />
              ) : (
                <View key={`gap-${d}`} style={styles.cell} />
              ),
            )}
          </View>
        ))}
        <Text style={[type.caption, styles.dim]}>{t.calendar.hint}</Text>
        {onShareMonth && [...posts.keys()].some((day) => monthOf(day) === month) ? (
          <View style={styles.share}>
            <Pill label={t.recap.open} icon="share-outline" onPress={() => onShareMonth(month)} testID="share-month" />
          </View>
        ) : null}
      </View>
    </FontCap>
  );
}

function Day({
  day,
  items,
  proof,
  onPress,
}: {
  day: MonthDay;
  items: readonly FeedItem[] | undefined;
  proof: boolean;
  onPress: (date: string) => void;
}) {
  const isLocked = useProofLock();
  const first = items?.[0];
  const label = formatLongDate(day.date);
  if (first) {
    return (
      <FontCap max={FONT_SCALE.tight}>
        <Pressable
          style={({ pressed }) => [styles.cell, styles.photo, pressed && styles.pressed]}
          onPress={() => onPress(day.date)}
          accessibilityRole="button"
          accessibilityLabel={t.calendar.dayA11y(label, items.length)}
          testID="calendar-day"
        >
          <Photo uri={first.photos.back} front={false} blur={isLocked(first) ? 10 : 0} />
          <Text style={[styles.number, styles.onPhoto]}>{day.day}</Text>
          {items.length > 1 ? (
            <View style={styles.more}>
              <Text style={styles.moreText}>{items.length}</Text>
            </View>
          ) : null}
        </Pressable>
      </FontCap>
    );
  }
  return (
    <FontCap max={FONT_SCALE.tight}>
      <View
        style={[styles.cell, styles.box, proof && styles.proof, day.today && styles.today]}
        accessible
        accessibilityLabel={proof ? t.calendar.proofOnly(label) : label}
      >
        <Text style={[styles.number, proof ? styles.onProof : day.future ? styles.dim : styles.muted]}>{day.day}</Text>
      </View>
    </FontCap>
  );
}

function Arrow({
  icon,
  label,
  disabled,
  onPress,
}: {
  icon: 'chevron-back' | 'chevron-forward';
  label: string;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <FontCap max={FONT_SCALE.tight}>
      <Pressable
        onPress={onPress}
        disabled={disabled}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled }}
        testID={icon === 'chevron-back' ? 'calendar-previous' : 'calendar-next'}
        style={({ pressed }) => [styles.arrow, pressed && styles.pressed]}
      >
        <Ionicons name={icon} size={22} color={disabled ? colors.textDim : colors.text} />
      </Pressable>
    </FontCap>
  );
}

const GAP = 4;

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, gap: GAP },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.sm },
  title: { flex: 1, alignItems: 'center' },
  arrow: { padding: spacing.xs },
  share: { alignItems: 'center', marginTop: spacing.sm },
  text: { color: colors.text },
  muted: { color: colors.textMuted },
  dim: { color: colors.textDim, textAlign: 'center', marginTop: spacing.xs },
  row: { flexDirection: 'row', gap: GAP },
  cell: { flex: 1 },
  weekday: { color: colors.textMuted, fontSize: 11, lineHeight: 14, fontWeight: '700', textAlign: 'center' },
  box: {
    aspectRatio: 3 / 4,
    borderRadius: 6,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photo: { aspectRatio: 3 / 4, borderRadius: 6, overflow: 'hidden', backgroundColor: colors.surfaceAlt },
  proof: { backgroundColor: colors.accent },
  today: { borderWidth: 1.5, borderColor: colors.text },
  pressed: { opacity: 0.7 },
  number: { fontSize: 12, lineHeight: 15, fontWeight: '800' },
  onProof: { color: colors.accentText },
  onPhoto: {
    position: 'absolute',
    top: 3,
    left: 5,
    color: colors.text,
    textShadowColor: 'rgba(0,0,0,0.8)',
    textShadowRadius: 4,
  },
  more: {
    position: 'absolute',
    right: 3,
    bottom: 3,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    paddingHorizontal: 3,
    backgroundColor: colors.scrim,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moreText: { color: colors.text, fontSize: 10, lineHeight: 12, fontWeight: '800' },
});
