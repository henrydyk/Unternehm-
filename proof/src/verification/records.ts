/**
 * Personal bests. A new proof is a record when its activity beats every
 * earlier proof of the same sport (the first proof of a sport has nothing to
 * beat). The server stamps the same on insert: public.on_post_records().
 */

export const RECORD_KINDS = [
  'longest_run',
  'fastest_run',
  'longest_ride',
  'fastest_ride',
  'longest_hike',
  'longest_swim',
  'longest_gym',
  'longest_team',
  'longest_climb',
] as const;
export type RecordKind = (typeof RECORD_KINDS)[number];

export type RecordSport = 'run' | 'ride' | 'hike' | 'gym' | 'swim' | 'team' | 'climb';

/** Longest by meters (the rest of the "longest_" kinds go by time). */
const DISTANCE_KINDS: readonly RecordKind[] = ['longest_run', 'longest_ride', 'longest_hike', 'longest_swim'];

/** Pace records need at least this distance, so a short sprint does not count. */
export const PACE_RECORD_MIN_M = 2000;

export interface RecordActivity {
  sport: RecordSport;
  distanceM: number | null;
  durationS: number;
  avgPaceSPerKm: number | null;
}

export const RECORD_KINDS_BY_SPORT: Record<RecordSport, readonly RecordKind[]> = {
  run: ['longest_run', 'fastest_run'],
  ride: ['longest_ride', 'fastest_ride'],
  hike: ['longest_hike'],
  gym: ['longest_gym'],
  swim: ['longest_swim'],
  team: ['longest_team'],
  climb: ['longest_climb'],
};

export function isRecordKind(value: unknown): value is RecordKind {
  return (RECORD_KINDS as readonly unknown[]).includes(value);
}

/**
 * The value a record compares: meters, seconds, or seconds per km (lower is
 * better). Null if the activity does not count for this kind.
 */
export function recordValue(kind: RecordKind, a: RecordActivity): number | null {
  if (!RECORD_KINDS_BY_SPORT[a.sport].includes(kind)) return null;
  if (DISTANCE_KINDS.includes(kind)) return a.distanceM && a.distanceM > 0 ? a.distanceM : null;
  if (kind === 'fastest_run' || kind === 'fastest_ride') {
    const pace = a.avgPaceSPerKm;
    return pace && pace > 0 && (a.distanceM ?? 0) >= PACE_RECORD_MIN_M ? pace : null;
  }
  return a.durationS > 0 ? a.durationS : null;
}

/** Is `a` better than `b` for this kind? */
function beats(kind: RecordKind, a: number, b: number): boolean {
  return kind.startsWith('fastest_') ? a < b : a > b;
}

/** The records `next` sets against all earlier proofs (any sport; others are ignored). */
export function newRecords(previous: readonly RecordActivity[], next: RecordActivity): RecordKind[] {
  return RECORD_KINDS_BY_SPORT[next.sport].filter((kind) => {
    const value = recordValue(kind, next);
    if (value === null) return false;
    const earlier = previous.map((p) => recordValue(kind, p)).filter((v): v is number => v !== null);
    return earlier.length > 0 && earlier.every((v) => beats(kind, value, v));
  });
}

export interface PersonalBest<T> {
  kind: RecordKind;
  /** Meters, seconds or seconds per km, see recordValue(). */
  value: number;
  item: T;
}

/** The best proof per kind, in the order of RECORD_KINDS. Ties go to the earlier proof (input order). */
export function personalBests<T>(items: readonly T[], activityOf: (item: T) => RecordActivity): PersonalBest<T>[] {
  const bests: PersonalBest<T>[] = [];
  for (const kind of RECORD_KINDS) {
    let best: PersonalBest<T> | null = null;
    for (const item of items) {
      const value = recordValue(kind, activityOf(item));
      if (value !== null && (!best || beats(kind, value, best.value))) best = { kind, value, item };
    }
    if (best) bests.push(best);
  }
  return bests;
}
