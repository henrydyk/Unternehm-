import { StyleSheet, Text, View } from 'react-native';

import { t } from '@/i18n';
import { calendarWeeks, countProofDays } from '@/lib/calendar';
import { colors, radius, spacing, type } from '@/theme';

interface ProofCalendarProps {
  /** Berlin days with a proof. */
  days: readonly string[];
  today: string;
}

/** 16 weeks as columns (Monday on top), one square per day, lit with a proof. */
export function ProofCalendar({ days, today }: ProofCalendarProps) {
  const weeks = calendarWeeks(today, days);
  const count = countProofDays(today, days);
  return (
    <View style={styles.card} accessible accessibilityLabel={t.calendar.a11y(count)} testID="proof-calendar">
      <View style={styles.header}>
        <Text style={[type.section, styles.text]}>{t.calendar.title}</Text>
        <Text style={[type.caption, styles.text]}>{t.calendar.days(count)}</Text>
      </View>
      <View style={styles.grid}>
        {weeks.map((week) => (
          <View key={week[0]?.date} style={styles.week}>
            {week.map((day) => (
              <View
                key={day.date}
                style={[
                  styles.day,
                  day.future ? styles.future : day.proof ? styles.proof : styles.empty,
                  day.today && styles.today,
                ]}
              />
            ))}
          </View>
        ))}
      </View>
    </View>
  );
}

const GAP = 3;

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.md },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  muted: { color: colors.textMuted },
  text: { color: colors.text },
  grid: { flexDirection: 'row', gap: GAP },
  week: { flex: 1, gap: GAP },
  day: { aspectRatio: 1, borderRadius: 3 },
  empty: { backgroundColor: colors.surfaceAlt },
  proof: { backgroundColor: colors.accent },
  future: { backgroundColor: 'transparent' },
  today: { borderWidth: 1.5, borderColor: colors.text },
});
