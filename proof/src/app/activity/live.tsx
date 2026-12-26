import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, View } from 'react-native';

import { BigNumber } from '@/components/BigNumber';
import { Button } from '@/components/Button';
import { GpsBadge } from '@/components/GpsBadge';
import { HoldButton } from '@/components/HoldButton';
import { KeepScreenOn } from '@/components/KeepScreenOn';
import { LocationBlocked } from '@/components/LocationBlocked';
import { Screen } from '@/components/Screen';
import { SportIcon } from '@/components/SportIcon';
import { Text } from '@/components/Text';
import { dataStore } from '@/data';
import type { TrackPoint } from '@/data/types';
import { useNow } from '@/hooks/useNow';
import { t } from '@/i18n';
import { errorText } from '@/lib/errors';
import { addClockSample, toFixClock } from '@/lib/fixClock';
import { formatDuration, formatKm, formatPace, formatSpeedKmh } from '@/lib/format';
import { addFix, emptyLiveDistance } from '@/lib/liveDistance';
import { ensureLocationAccess, watchTrack, type LocationAccess } from '@/services/tracking';
import { colors, spacing, type } from '@/theme';
import type { GpsSport } from '@/verification/rules';

type Phase = 'connecting' | 'blocked' | 'ready' | 'running' | 'saving';

/** Live GPS tracking for running and cycling. */
export default function LiveScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ sport?: string }>();
  const sport: GpsSport = params.sport === 'ride' || params.sport === 'hike' ? params.sport : 'run';

  const [phase, setPhase] = useState<Phase>('connecting');
  const [access, setAccess] = useState<LocationAccess>('granted');
  const [attempt, setAttempt] = useState(0);
  const [fix, setFix] = useState<TrackPoint | null>(null);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [distanceM, setDistanceM] = useState(0);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [error, setError] = useState<unknown>(null);

  // Fixes are collected outside React state: up to one per second for hours.
  const recording = useRef(false);
  const points = useRef<TrackPoint[]>([]);
  const live = useRef(emptyLiveDistance());
  const clock = useRef<number[]>([]);

  const now = useNow(phase === 'running');
  const elapsedS = startedAt ? Math.max(0, (now - startedAt) / 1000) : 0;

  // Ask for location, then keep GPS running while this screen is open.
  useEffect(() => {
    let cancelled = false;
    let stop: (() => void) | null = null;
    void (async () => {
      const result = await ensureLocationAccess();
      if (cancelled) return;
      if (result !== 'granted') {
        setAccess(result);
        setPhase('blocked');
        return;
      }
      try {
        const remove = await watchTrack((point) => {
          clock.current = addClockSample(clock.current, Date.now(), point.ts);
          setFix(point);
          if (!recording.current) return;
          points.current.push(point);
          live.current = addFix(live.current, point, sport);
          setDistanceM(live.current.distanceM);
        });
        if (cancelled) remove();
        else stop = remove;
        setPhase((p) => (p === 'connecting' ? 'ready' : p));
      } catch {
        if (cancelled) return;
        setAccess('unavailable');
        setPhase('blocked');
      }
    })();
    return () => {
      cancelled = true;
      stop?.();
    };
  }, [attempt, sport]);

  // Android back button: ask before throwing a running activity away.
  useEffect(() => {
    if (phase !== 'running') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setConfirmDiscard(true);
      return true;
    });
    return () => sub.remove();
  }, [phase]);

  const start = () => {
    points.current = [];
    live.current = emptyLiveDistance();
    recording.current = true;
    setDistanceM(0);
    setStartedAt(Date.now());
    setPhase('running');
  };

  const stop = async () => {
    if (startedAt === null) return;
    recording.current = false;
    setPhase('saving');
    setError(null);
    try {
      const activity = await dataStore.submitActivity({
        source: 'gps',
        sport,
        startedAt: toFixClock(clock.current, startedAt),
        endedAt: toFixClock(clock.current, Date.now()),
        points: points.current,
      });
      router.replace({ pathname: '/activity/result', params: { id: activity.id } });
    } catch (e) {
      recording.current = true;
      setError(e);
      setPhase('running');
    }
  };

  const discard = () => {
    recording.current = false;
    router.back();
  };

  if (phase === 'blocked') {
    return (
      <Screen>
        <Header sport={sport} onClose={() => router.back()} />
        <LocationBlocked
          access={access}
          onRetry={() => {
            setPhase('connecting');
            setAttempt((n) => n + 1);
          }}
        />
      </Screen>
    );
  }

  const running = phase === 'running' || phase === 'saving';
  const paceOrSpeed =
    sport === 'run'
      ? { value: formatPace(distanceM >= 50 ? elapsedS / (distanceM / 1000) : null), unit: t.units.perKm }
      : { value: formatSpeedKmh(distanceM, elapsedS), unit: t.units.kmh };

  return (
    <Screen
      footer={
        confirmDiscard ? (
          <View style={styles.confirm}>
            <Text style={[type.heading, styles.text]}>{t.activity.discardConfirm}</Text>
            <Button label={t.activity.discardYes} variant="danger" onPress={discard} />
            <Button label={t.activity.discardNo} variant="secondary" onPress={() => setConfirmDiscard(false)} />
          </View>
        ) : running ? (
          <>
            <Text style={[type.caption, styles.hint]}>{t.activity.keepOpen}</Text>
            <HoldButton
              label={phase === 'saving' ? t.activity.checking : t.activity.holdToStop}
              onComplete={() => void stop()}
              disabled={phase === 'saving'}
            />
          </>
        ) : (
          <Button label={t.activity.start} onPress={start} disabled={phase !== 'ready'} />
        )
      }
    >
      {running ? <KeepScreenOn /> : null}
      <Header
        sport={sport}
        onClose={() => (running ? setConfirmDiscard(true) : router.back())}
        closeLabel={running ? t.activity.discard : t.common.back}
      />
      <GpsBadge fix={fix} />

      <View style={styles.center}>
        <BigNumber value={formatDuration(elapsedS)} size="hero" align="center" />
        <View style={styles.stats}>
          <View style={styles.stat}>
            <BigNumber value={formatKm(distanceM)} unit={t.units.km} label={t.post.distance} align="center" />
          </View>
          <View style={styles.stat}>
            <BigNumber
              value={paceOrSpeed.value}
              unit={paceOrSpeed.unit}
              label={sport === 'run' ? t.post.pace : t.activity.speed}
              align="center"
            />
          </View>
        </View>
        {phase === 'ready' ? <Text style={[type.body, styles.hint]}>{t.activity.readyHint}</Text> : null}
        {error ? (
          <Text style={[type.body, styles.error]}>{errorText(error, t.common.error, t.activity.savedOffline)}</Text>
        ) : null}
      </View>
    </Screen>
  );
}

function Header({ sport, onClose, closeLabel = t.common.back }: { sport: GpsSport; onClose: () => void; closeLabel?: string }) {
  return (
    <View style={styles.header}>
      <View style={styles.sport}>
        <SportIcon sport={sport} size={22} />
        <Text style={[type.navTitle, styles.text]}>{t.sportsLong[sport]}</Text>
      </View>
      <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button" accessibilityLabel={closeLabel}>
        <Ionicons name="close" size={28} color={colors.text} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 56,
  },
  sport: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  center: { flex: 1, justifyContent: 'center', gap: spacing.xxl },
  stats: { flexDirection: 'row', gap: spacing.lg },
  stat: { flex: 1 },
  hint: { color: colors.textMuted, textAlign: 'center' },
  error: { color: colors.danger, textAlign: 'center' },
  text: { color: colors.text, textAlign: 'center' },
  confirm: { gap: spacing.md },
});
