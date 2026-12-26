import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, Pressable, StyleSheet, View } from 'react-native';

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
import { formatDuration } from '@/lib/format';
import { findVenuesNear, sortByDistance, type NearbyVenue } from '@/services/overpass';
import { ensureLocationAccess, getCurrentFix, type LocationAccess } from '@/services/tracking';
import { colors, radius, spacing, sportColors, type } from '@/theme';
import { checkPing } from '@/verification/checkin';
import { RULES, type CheckinSport } from '@/verification/rules';

type Phase = 'locating' | 'blocked' | 'searching' | 'error' | 'pick' | 'starting' | 'session' | 'saving';

const INTERVAL_MS = RULES.checkin.sampleIntervalS * 1000;

function venueTitle(venue: NearbyVenue, sport: CheckinSport): string {
  return venue.name ?? (venue.sport && t.venueSports[venue.sport]) ?? t.activity.checkinPlace[sport].unnamed;
}

/** A fix, or null if the phone takes too long (e.g. indoors). */
/** A fresh fix, or null after `ms`. Notes the clock offset (see fixClock.ts). */
async function fixWithin(ms: number, clock: { current: number[] }): Promise<TrackPoint | null> {
  const timeout = new Promise<null>((resolve) => setTimeout(() => resolve(null), ms));
  const point = await Promise.race([getCurrentFix().catch(() => null), timeout]);
  if (point) clock.current = addClockSample(clock.current, Date.now(), point.ts);
  return point;
}

/** Team sport or climbing: check in at a place from OpenStreetMap, location every 3 min. */
export default function CheckinScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ sport?: string }>();
  const sport: CheckinSport = params.sport === 'climb' ? 'climb' : 'team';
  const C = { ...t.activity.checkin, ...t.activity.checkinPlace[sport] };

  const [phase, setPhase] = useState<Phase>('locating');
  const [access, setAccess] = useState<LocationAccess>('granted');
  const [attempt, setAttempt] = useState(0);
  const [fix, setFix] = useState<TrackPoint | null>(null);
  const [venues, setVenues] = useState<NearbyVenue[]>([]);
  const [selected, setSelected] = useState<NearbyVenue | null>(null);
  const [pings, setPings] = useState<TrackPoint[]>([]);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [nextPingAt, setNextPingAt] = useState(0);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const pingsRef = useRef<TrackPoint[]>([]);
  const nextPingAtRef = useRef(0);
  const clockRef = useRef<number[]>([]);

  const now = useNow(phase === 'session');

  // 1. Location, 2. pitches around it.
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const result = await ensureLocationAccess();
      if (cancelled) return;
      if (result !== 'granted') {
        setAccess(result);
        setPhase('blocked');
        return;
      }
      const position = await fixWithin(20_000, clockRef);
      if (cancelled) return;
      if (!position) {
        setAccess('unavailable');
        setPhase('blocked');
        return;
      }
      setFix(position);
      setPhase('searching');
      try {
        const found = await findVenuesNear(position, sport);
        if (cancelled) return;
        setVenues(found);
        setSelected(found[0] ?? null);
        setPhase('pick');
      } catch {
        if (!cancelled) setPhase('error');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [attempt, sport]);

  // During the session: one location query every 3 minutes.
  useEffect(() => {
    if (phase !== 'session') return;
    let busy = false;
    let cancelled = false;
    const id = setInterval(() => {
      if (busy || Date.now() < nextPingAtRef.current) return;
      busy = true;
      const requestedAt = Date.now();
      void fixWithin(30_000, clockRef).then((point) => {
        busy = false;
        if (cancelled) return;
        nextPingAtRef.current = requestedAt + INTERVAL_MS;
        setNextPingAt(nextPingAtRef.current);
        if (!point) return;
        pingsRef.current = [...pingsRef.current, point];
        setPings(pingsRef.current);
        setFix(point);
      });
    }, 1000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [phase]);

  useEffect(() => {
    if (phase !== 'session') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setConfirmDiscard(true);
      return true;
    });
    return () => sub.remove();
  }, [phase]);

  const retry = () => {
    setPhase('locating');
    setAttempt((n) => n + 1);
  };

  const refreshFix = async () => {
    const position = await fixWithin(15_000, clockRef);
    if (!position) return;
    setFix(position);
    setVenues((list) => sortByDistance(list, position));
  };

  const checkIn = async () => {
    if (!selected) return;
    setPhase('starting');
    // A fresh fix: the one from opening the screen may be minutes old.
    const position = await fixWithin(20_000, clockRef);
    if (!position) {
      setPhase('pick');
      return;
    }
    setFix(position);
    if (!checkPing(position, selected.polygon).inside) {
      setVenues((list) => sortByDistance(list, position));
      setPhase('pick');
      return;
    }
    pingsRef.current = [position];
    setPings(pingsRef.current);
    const start = Date.now();
    nextPingAtRef.current = start + INTERVAL_MS;
    setNextPingAt(nextPingAtRef.current);
    setStartedAt(start);
    setPhase('session');
  };

  const stop = async () => {
    if (!selected || startedAt === null) return;
    setPhase('saving');
    setError(null);
    const last = await fixWithin(10_000, clockRef);
    if (last) pingsRef.current = [...pingsRef.current, last];
    const { distanceM: _distance, ...venue } = selected;
    try {
      const activity = await dataStore.submitActivity({
        source: 'checkin',
        sport,
        venue,
        startedAt: toFixClock(clockRef.current, startedAt),
        endedAt: toFixClock(clockRef.current, Date.now()),
        pings: pingsRef.current,
      });
      router.replace({ pathname: '/activity/result', params: { id: activity.id } });
    } catch (e) {
      setError(e);
      setPhase('session');
    }
  };

  const header = (
    <View style={styles.header}>
      <View style={styles.sport}>
        <SportIcon sport={sport} size={22} />
        <Text style={[type.label, styles.text]}>{t.sportsLong[sport]}</Text>
      </View>
      <Pressable
        onPress={() => (phase === 'session' ? setConfirmDiscard(true) : router.back())}
        hitSlop={12}
        accessibilityRole="button"
        accessibilityLabel={phase === 'session' ? t.activity.discard : t.common.back}
      >
        <Ionicons name="close" size={28} color={colors.text} />
      </Pressable>
    </View>
  );

  if (phase === 'blocked') {
    return (
      <Screen>
        {header}
        <LocationBlocked access={access} onRetry={retry} />
      </Screen>
    );
  }

  if (phase === 'locating' || phase === 'searching' || phase === 'error') {
    return (
      <Screen footer={phase === 'error' ? <Button label={t.common.retry} onPress={retry} /> : undefined}>
        {header}
        <View style={styles.centered}>
          {phase === 'error' ? null : <ActivityIndicator color={colors.text} />}
          <Text style={[type.body, styles.muted]}>
            {phase === 'locating' ? C.locating : phase === 'searching' ? C.searching : C.error}
          </Text>
        </View>
      </Screen>
    );
  }

  if (phase === 'session' || phase === 'saving') {
    const elapsedS = startedAt ? Math.max(0, (now - startedAt) / 1000) : 0;
    const inside = selected ? pings.filter((p) => checkPing(p, selected.polygon).inside).length : 0;
    const expected = Math.floor(elapsedS / RULES.checkin.sampleIntervalS) + 1;
    return (
      <Screen
        footer={
          confirmDiscard ? (
            <View style={styles.list}>
              <Text style={[type.heading, styles.text]}>{t.activity.discardConfirm}</Text>
              <Button label={t.activity.discardYes} variant="danger" onPress={() => router.back()} />
              <Button label={t.activity.discardNo} variant="secondary" onPress={() => setConfirmDiscard(false)} />
            </View>
          ) : (
            <>
              <Text style={[type.caption, styles.muted, styles.textCenter]}>{t.activity.keepOpen}</Text>
              <HoldButton
                label={phase === 'saving' ? t.activity.checking : t.activity.holdToStop}
                onComplete={() => void stop()}
                disabled={phase === 'saving'}
              />
            </>
          )
        }
      >
        <KeepScreenOn />
        {header}
        <Text style={[type.title, styles.text]} numberOfLines={1}>
          {selected ? venueTitle(selected, sport) : ''}
        </Text>
        <View style={styles.center}>
          <BigNumber value={formatDuration(elapsedS)} size="hero" align="center" />
          <Text style={[type.bodyBold, styles.text, styles.textCenter]}>
            {C.inside(inside, Math.max(expected, pings.length))}
          </Text>
          <Text style={[type.caption, styles.muted, styles.textCenter]}>
            {C.nextQuery(formatDuration(Math.max(0, (nextPingAt - now) / 1000)))}
          </Text>
          <Text style={[type.caption, styles.muted, styles.textCenter]}>
            {C.rules(RULES.checkin.minDurationS / 60)}
          </Text>
          {error ? (
            <Text style={[type.body, styles.error]}>{errorText(error, t.common.error, t.activity.savedOffline)}</Text>
          ) : null}
        </View>
      </Screen>
    );
  }

  // phase: pick | starting
  const selectedInside = selected && fix ? checkPing(fix, selected.polygon).inside : false;
  return (
    <Screen
      scroll
      footer={
        <>
          {selected && !selectedInside ? (
            <Text style={[type.caption, styles.muted, styles.textCenter]}>{C.goCloser}</Text>
          ) : null}
          <Button
            label={C.checkIn}
            onPress={() => void checkIn()}
            disabled={!selectedInside}
            loading={phase === 'starting'}
          />
        </>
      }
    >
      {header}
      <Text style={[type.title, styles.text]}>{C.title}</Text>
      <View style={styles.row}>
        <GpsBadge fix={fix} />
        <Pressable onPress={() => void refreshFix()} hitSlop={8} accessibilityRole="button">
          <Text style={[type.caption, styles.link]}>{C.refresh}</Text>
        </Pressable>
      </View>

      {venues.length === 0 ? (
        <Text style={[type.body, styles.muted]}>{C.none}</Text>
      ) : (
        <View style={styles.list}>
          {venues.map((venue) => {
            const here = fix ? checkPing(fix, venue.polygon).inside : false;
            const isSelected = selected?.osmId === venue.osmId;
            return (
              <Pressable
                key={venue.osmId}
                accessibilityRole="radio"
                accessibilityState={{ selected: isSelected }}
                onPress={() => setSelected(venue)}
                style={[styles.venue, isSelected && styles.venueSelected]}
              >
                <View style={styles.flex}>
                  <Text style={[type.bodyBold, styles.text]} numberOfLines={1}>
                    {venueTitle(venue, sport)}
                  </Text>
                  {venue.sport && venue.name ? (
                    <Text style={[type.caption, styles.muted]}>{t.venueSports[venue.sport] ?? venue.sport}</Text>
                  ) : null}
                </View>
                <Text style={[type.caption, here ? styles.here : styles.muted]}>
                  {here ? C.here : C.away(Math.round(venue.distanceM))}
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}
      <Text style={[type.caption, styles.credit]}>{C.osmCredit}</Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 56 },
  sport: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.lg },
  center: { flex: 1, justifyContent: 'center', gap: spacing.lg },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.md,
    marginBottom: spacing.lg,
  },
  list: { gap: spacing.sm },
  venue: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: colors.surface,
    padding: spacing.lg,
  },
  venueSelected: { borderColor: sportColors.team },
  flex: { flex: 1 },
  text: { color: colors.text },
  textCenter: { textAlign: 'center' },
  muted: { color: colors.textMuted },
  here: { color: colors.success },
  link: { color: colors.text, textDecorationLine: 'underline' },
  error: { color: colors.danger, textAlign: 'center' },
  credit: { color: colors.textDim, marginTop: spacing.xl },
});
