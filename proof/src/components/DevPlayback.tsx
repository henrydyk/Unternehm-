import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/Text';
import { dataStore, type ActivitySubmission } from '@/data';
import type { Activity, Sport } from '@/data/types';
import { CHECKIN_SCENARIOS, GPS_SCENARIOS, type CheckinScenario, type GpsScenario } from '@/dev/testRoutes';
import { simulateWorkout, WORKOUT_SCENARIOS } from '@/dev/testWorkouts';
import { t } from '@/i18n';
import { colors, radius, spacing, sportColors, type } from '@/theme';
import { HEALTH_SPORTS, type CheckinSport } from '@/verification/rules';

import { SportIcon } from './SportIcon';

interface Item {
  key: string;
  label: string;
  make: (now: number) => ActivitySubmission;
}

function gpsItem(key: GpsScenario): Item {
  return {
    key,
    label: t.activity.dev.scenarios[key],
    make: (now) => {
      const rec = GPS_SCENARIOS[key](now);
      return { source: 'gps', sport: rec.sport, startedAt: rec.startedAt, endedAt: rec.endedAt, points: rec.points };
    },
  };
}

function checkinItem(key: CheckinScenario, sport: CheckinSport = 'team'): Item {
  return {
    key: `${sport}-${key}`,
    label: t.activity.dev.scenarios[key],
    make: (now) => {
      const rec = CHECKIN_SCENARIOS[key](now);
      return {
        source: 'checkin',
        sport,
        venue: rec.venue,
        startedAt: rec.startedAt,
        endedAt: rec.endedAt,
        pings: rec.pings,
      };
    },
  };
}

/** Built at render time: labels follow the language. */
const groups = (): { sport: Sport; items: Item[] }[] => [
  {
    sport: 'run',
    items: (['runValid', 'runWithCar', 'runWithJump', 'runMocked', 'runTooShort'] as const).map(gpsItem),
  },
  { sport: 'ride', items: (['rideValid', 'rideStopAndGo'] as const).map(gpsItem) },
  { sport: 'hike', items: (['hikeValid', 'hikeWithBus'] as const).map(gpsItem) },
  ...HEALTH_SPORTS.map((sport) => ({
    sport,
    items: WORKOUT_SCENARIOS.filter((s) => sport === 'gym' || s === 'valid' || s === 'manual').map((scenario) => ({
      key: `${sport}-${scenario}`,
      label: t.activity.gym.scenarios[scenario],
      make: (now: number): ActivitySubmission => ({
        source: 'health',
        sport,
        workout: simulateWorkout(scenario, now, sport),
      }),
    })),
  })),
  // The test pitch is not on OpenStreetMap, so a real server rejects it (venue_unknown).
  ...(dataStore.backend === 'local'
    ? [
        {
          sport: 'team' as const,
          items: (['teamValid', 'teamOutside', 'teamLeftEarly'] as const).map((key) => checkinItem(key)),
        },
        { sport: 'climb' as const, items: [checkinItem('teamValid', 'climb')] },
      ]
    : []),
];

/**
 * Dev only: plays a recorded activity through the real verification and
 * storage, so the checks can be tried without going for a run.
 */
export function DevPlayback({ onPlayed }: { onPlayed: (activity: Activity) => void }) {
  const [busy, setBusy] = useState<string | null>(null);

  const play = async (item: Item) => {
    setBusy(item.key);
    try {
      onPlayed(await dataStore.submitActivity(item.make(Date.now())));
    } finally {
      setBusy(null);
    }
  };

  return (
    <View style={styles.panel}>
      <Text style={[type.label, styles.title]}>{t.activity.dev.title}</Text>
      <Text style={[type.caption, styles.hint]}>{t.activity.dev.hint}</Text>
      {groups().map((group) => (
        <View key={group.sport} style={styles.group}>
          <View style={styles.groupHeader}>
            <SportIcon sport={group.sport} size={16} />
            <Text style={[type.caption, { color: sportColors[group.sport] }]}>{t.sports[group.sport]}</Text>
          </View>
          <View style={styles.items}>
            {group.items.map((item) => (
              <Pressable
                key={item.key}
                accessibilityRole="button"
                disabled={busy !== null}
                onPress={() => void play(item)}
                style={({ pressed }) => [
                  styles.chip,
                  busy === item.key && { borderColor: colors.primary },
                  (pressed || busy === item.key) && styles.pressed,
                  busy !== null && busy !== item.key && styles.dimmed,
                ]}
              >
                <Text style={[type.caption, styles.chipText]}>{item.label}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.md,
  },
  title: { color: colors.warning },
  hint: { color: colors.textMuted },
  group: { gap: spacing.sm },
  groupHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  items: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  chipText: { color: colors.text },
  pressed: { opacity: 0.7 },
  dimmed: { opacity: 0.4 },
});
