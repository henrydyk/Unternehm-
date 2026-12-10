import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { BigNumber } from '@/components/BigNumber';
import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { dataStore } from '@/data';
import type { HealthWorkout } from '@/data/types';
import { WORKOUT_SCENARIOS, type WorkoutScenario } from '@/dev/testWorkouts';
import { t } from '@/i18n';
import { showDevTools } from '@/lib/devTools';
import { formatDuration, formatTimeAgo } from '@/lib/format';
import { healthProvider } from '@/services/health';
import { colors, radius, spacing, sportColors, type } from '@/theme';
import { verifyHealthWorkout } from '@/verification/health';

const DAY_MS = 86_400_000;

/** Gym: pick a finished workout from Apple Health / Health Connect (simulated in the prototype). */
export default function GymScreen() {
  const router = useRouter();
  const G = t.activity.gym;
  const [scenario, setScenario] = useState<WorkoutScenario>(healthProvider.getScenario());
  const [workouts, setWorkouts] = useState<HealthWorkout[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      await healthProvider.requestPermission();
      const list = await healthProvider.getRecentWorkouts(Date.now() - DAY_MS);
      if (!cancelled) setWorkouts(list);
    })();
    return () => {
      cancelled = true;
    };
  }, [scenario]);

  const pickScenario = (next: WorkoutScenario) => {
    healthProvider.setScenario(next);
    setWorkouts(null);
    setScenario(next);
  };

  const check = async (workout: HealthWorkout) => {
    setBusy(workout.id);
    setError(false);
    try {
      const activity = await dataStore.submitActivity({ source: 'health', sport: 'gym', workout });
      router.replace({ pathname: '/activity/result', params: { id: activity.id } });
    } catch {
      setError(true);
      setBusy(null);
    }
  };

  return (
    <Screen scroll>
      <ScreenHeader back title={G.title} />
      <Text style={[type.body, styles.muted]}>{G.hint}</Text>

      <View style={styles.list}>
        {workouts === null ? (
          <ActivityIndicator color={colors.accent} />
        ) : workouts.length === 0 ? (
          <Text style={[type.body, styles.muted]}>{G.empty}</Text>
        ) : (
          workouts.map((w) => <WorkoutCard key={w.id} workout={w} busy={busy === w.id} onCheck={() => void check(w)} />)
        )}
        {error ? <Text style={[type.body, styles.error]}>{t.common.error}</Text> : null}
      </View>

      <Text style={[type.caption, styles.note]}>{G.simulated}</Text>

      {showDevTools ? (
        <View style={styles.dev}>
          <Text style={[type.label, styles.devTitle]}>{G.devScenario}</Text>
          <View style={styles.chips}>
            {WORKOUT_SCENARIOS.map((s) => (
              <Pressable
                key={s}
                accessibilityRole="radio"
                accessibilityState={{ selected: s === scenario }}
                onPress={() => pickScenario(s)}
                style={[styles.chip, s === scenario && styles.chipActive]}
              >
                <Text style={[type.caption, s === scenario ? styles.chipTextActive : styles.text]}>
                  {G.scenarios[s]}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}
    </Screen>
  );
}

function WorkoutCard({ workout, busy, onCheck }: { workout: HealthWorkout; busy: boolean; onCheck: () => void }) {
  const G = t.activity.gym;
  const now = new Date();
  const preview = verifyHealthWorkout(workout, now.getTime());
  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Text style={[type.heading, styles.text]}>{G.workout}</Text>
        <Text style={[type.caption, styles.muted]}>
          {G.ended(formatTimeAgo(new Date(workout.endedAt).toISOString(), now))}
        </Text>
      </View>
      <View style={styles.stats}>
        <View style={styles.stat}>
          <BigNumber value={formatDuration(preview.durationS)} label={t.post.duration} size="numberSm" />
        </View>
        <View style={styles.stat}>
          <BigNumber
            value={preview.avgHeartRateBpm ?? '–'}
            unit={preview.avgHeartRateBpm ? t.units.bpm : undefined}
            label={t.post.avgHeartRate}
            size="numberSm"
          />
        </View>
      </View>
      <Text style={[type.caption, styles.muted]}>
        {[workout.sourceName, workout.userEntered ? G.handEntered : null, preview.avgHeartRateBpm ? null : G.noHeartRate]
          .filter(Boolean)
          .join(' · ')}
      </Text>
      <Button label={G.check} onPress={onCheck} loading={busy} />
    </View>
  );
}

const styles = StyleSheet.create({
  muted: { color: colors.textMuted },
  text: { color: colors.text },
  error: { color: colors.danger },
  list: { gap: spacing.md, marginTop: spacing.xl },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.md },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  stats: { flexDirection: 'row', gap: spacing.lg },
  stat: { flex: 1 },
  note: { color: colors.textDim, marginTop: spacing.xl },
  dev: {
    marginTop: spacing.xl,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.md,
  },
  devTitle: { color: colors.warning },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  chipActive: { backgroundColor: sportColors.gym, borderColor: sportColors.gym },
  chipTextActive: { color: colors.bg },
});
