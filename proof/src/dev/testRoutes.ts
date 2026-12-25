/**
 * Test recordings for unit tests and the dev button "Testroute abspielen".
 * Generated deterministically along real Berlin paths, with GPS-like noise,
 * so the verification can be tried at a desk. Pure TypeScript.
 */
import { haversineM, interpolate, offsetM } from '../verification/geo';
import type { GpsSport } from '../verification/rules';
import type { LatLng, LngLatRing, TrackPoint } from '../verification/types';

/** Loop around Tempelhofer Feld, about 6 km. */
export const TEMPELHOF_LOOP: LatLng[] = [
  { lat: 52.4797, lng: 13.3935 },
  { lat: 52.4802, lng: 13.3990 },
  { lat: 52.4801, lng: 13.4045 },
  { lat: 52.4793, lng: 13.4110 },
  { lat: 52.4776, lng: 13.4178 },
  { lat: 52.4740, lng: 13.4186 },
  { lat: 52.4700, lng: 13.4183 },
  { lat: 52.4668, lng: 13.4140 },
  { lat: 52.4657, lng: 13.4060 },
  { lat: 52.4655, lng: 13.3990 },
  { lat: 52.4672, lng: 13.3925 },
  { lat: 52.4705, lng: 13.3893 },
  { lat: 52.4745, lng: 13.3890 },
  { lat: 52.4797, lng: 13.3935 },
];

/** Straight-ish road south of the field (Tempelhofer Damm), for the car scenarios. */
const ROAD: LatLng[] = [
  { lat: 52.4655, lng: 13.3990 },
  { lat: 52.4560, lng: 13.3850 },
  { lat: 52.4440, lng: 13.3860 },
  { lat: 52.4330, lng: 13.3840 },
  { lat: 52.4220, lng: 13.3860 },
];

/** A small football pitch in the Hasenheide (same shape as the seed's "Bolzplatz"). */
export const TEST_PITCH = {
  osmId: 'way/0000001',
  name: 'Bolzplatz Hasenheide (Test)',
  sport: 'soccer',
  polygon: [
    [13.4164, 52.4851],
    [13.4176, 52.4851],
    [13.4176, 52.4859],
    [13.4164, 52.4859],
    [13.4164, 52.4851],
  ] as LngLatRing,
};
const PITCH_CENTER: LatLng = { lat: 52.4855, lng: 13.417 };

/** Small deterministic PRNG. */
function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let r = Math.imul(a ^ (a >>> 15), 1 | a);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function gaussian(rand: () => number): number {
  const u = Math.max(rand(), 1e-12);
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rand());
}

/** Position `s` meters along a polyline (clamped to its end). */
function pointAlong(path: readonly LatLng[], cumulative: readonly number[], s: number): LatLng {
  for (let i = 1; i < path.length; i++) {
    const end = cumulative[i]!;
    if (s <= end) {
      const start = cumulative[i - 1]!;
      const f = end === start ? 0 : (s - start) / (end - start);
      return interpolate(path[i - 1]!, path[i]!, f);
    }
  }
  return path[path.length - 1]!;
}

export interface SimulateOptions {
  path: readonly LatLng[];
  laps?: number;
  startTs: number;
  /** Seconds between fixes. */
  intervalS: number;
  /** Speed in m/s at `t` seconds after start and `s` meters along the path. */
  speedAt: (t: number, s: number) => number;
  /** Stop after this distance (default: whole path). */
  distanceM?: number;
  /** Stop after this time (default: none). */
  maxDurationS?: number;
  /** Typical GPS error in meters (correlated, like a real phone). */
  noiseM?: number;
  accuracyM?: [number, number];
  seed?: number;
}

/** Walks along a path and records fixes like watchPositionAsync would. */
export function simulateTrack(options: SimulateOptions): TrackPoint[] {
  const laps = options.laps ?? 1;
  const path: LatLng[] = [];
  for (let lap = 0; lap < laps; lap++) path.push(...(lap === 0 ? options.path : options.path.slice(1)));
  const cumulative = [0];
  for (let i = 1; i < path.length; i++) cumulative.push(cumulative[i - 1]! + haversineM(path[i - 1]!, path[i]!));
  const total = Math.min(options.distanceM ?? Infinity, cumulative[cumulative.length - 1]!);

  const rand = mulberry32(options.seed ?? 1);
  const noise = options.noiseM ?? 3;
  const keep = 0.85;
  const step = noise * Math.sqrt(1 - keep * keep);
  const [accMin, accMax] = options.accuracyM ?? [4, 12];

  const points: TrackPoint[] = [];
  let t = 0;
  let s = 0;
  let north = 0;
  let east = 0;
  for (;;) {
    const speed = Math.max(0, options.speedAt(t, s));
    const p = offsetM(pointAlong(path, cumulative, s), north, east);
    points.push({
      lat: p.lat,
      lng: p.lng,
      ts: options.startTs + Math.round(t * 1000),
      accuracy: Math.round(accMin + rand() * (accMax - accMin)),
      speed,
      mocked: false,
    });
    if (s >= total || (options.maxDurationS !== undefined && t >= options.maxDurationS)) break;
    t += options.intervalS;
    s = Math.min(total, s + speed * options.intervalS);
    north = keep * north + step * gaussian(rand);
    east = keep * east + step * gaussian(rand);
  }
  return points;
}

/** Slightly uneven pace around a target speed. */
function steady(mps: number, seed: number): (t: number) => number {
  const rand = mulberry32(seed);
  let factor = 1;
  return () => {
    factor = Math.min(1.08, Math.max(0.92, factor + (rand() - 0.5) * 0.02));
    return mps * factor;
  };
}

// --- Scenarios ---------------------------------------------------------------

export interface GpsRecording {
  kind: 'gps';
  sport: GpsSport;
  startedAt: number;
  endedAt: number;
  points: TrackPoint[];
}

export interface CheckinRecording {
  kind: 'checkin';
  venue: typeof TEST_PITCH;
  startedAt: number;
  endedAt: number;
  pings: TrackPoint[];
}

export type Recording = GpsRecording | CheckinRecording;

/** Shifts a recording (simulated from t = 0) so that it ended one minute before `now`. */
function gpsRecording(sport: GpsSport, points: TrackPoint[], now: number): GpsRecording {
  const shift = now - 60_000 - points[points.length - 1]!.ts;
  const shifted = points.map((p) => ({ ...p, ts: p.ts + shift }));
  return { kind: 'gps', sport, startedAt: shifted[0]!.ts, endedAt: shifted[shifted.length - 1]!.ts, points: shifted };
}

/** Check-in sessions end one minute before `now`. */
function startFor(now: number, durationS: number): number {
  return now - 60_000 - durationS * 1000;
}

function runAround(seed: number): TrackPoint[] {
  return simulateTrack({ path: TEMPELHOF_LOOP, startTs: 0, intervalS: 2, speedAt: steady(3.1, seed), seed });
}

export const GPS_SCENARIOS = {
  /** 6 km around Tempelhofer Feld at about 5:20/km. */
  runValid: (now: number) => gpsRecording('run', runAround(11), now),

  /** Two laps (about 12 km) at about 25 km/h. */
  rideValid: (now: number) =>
    gpsRecording(
      'ride',
      simulateTrack({
        path: TEMPELHOF_LOOP,
        laps: 2,
        startTs: 0,
        intervalS: 2,
        speedAt: steady(6.9, 12),
        seed: 12,
      }),
      now,
    ),

  /** Runs 1.5 km, then 3.5 km by car at 50 km/h, then runs again. */
  runWithCar: (now: number) => {
    const path = [...TEMPELHOF_LOOP.slice(8, 10), ...ROAD.slice(1)];
    const run = steady(3.0, 13);
    return gpsRecording(
      'run',
      simulateTrack({
        path,
        startTs: 0,
        intervalS: 1,
        speedAt: (t, s) => (s >= 1500 && s < 5000 ? 13.9 : run(t)),
        seed: 13,
      }),
      now,
    );
  },

  /** One lap (about 6 km) at about 5 km/h: a walk that counts as a hike. */
  hikeValid: (now: number) =>
    gpsRecording(
      'hike',
      simulateTrack({ path: TEMPELHOF_LOOP, startTs: 0, intervalS: 3, speedAt: steady(1.4, 15), seed: 15 }),
      now,
    ),

  /** A "hike" on a bus: 3 min at 30 km/h in the middle. */
  hikeWithBus: (now: number) => {
    const walk = steady(1.4, 16);
    return gpsRecording(
      'hike',
      simulateTrack({
        path: [...TEMPELHOF_LOOP.slice(8, 10), ...ROAD.slice(1)],
        startTs: 0,
        intervalS: 1,
        speedAt: (t, s) => (s >= 1200 && s < 2700 ? 8.3 : walk(t)),
        seed: 16,
      }),
      now,
    );
  },

  /** A "bike ride" that is really a car in city traffic: 0 to 50 km/h in seconds, over and over. */
  rideStopAndGo: (now: number) => {
    const cycle = (t: number) => {
      const c = t % 60;
      if (c < 6) return 2.5 * c; // accelerate
      if (c < 40) return 14; // drive
      if (c < 45) return Math.max(0, 14 - 3 * (c - 40)); // brake
      return 0; // red light
    };
    return gpsRecording(
      'ride',
      simulateTrack({
        path: [...ROAD, ...[...ROAD].reverse().slice(1)],
        startTs: 0,
        intervalS: 1,
        speedAt: cycle,
        maxDurationS: 20 * 60,
        noiseM: 1.5,
        seed: 14,
      }),
      now,
    );
  },

  /** The phone "teleports" 1.5 km away for half a minute and back (bad GPS or tampering). */
  runWithJump: (now: number) => {
    const points = runAround(15);
    for (let i = 600; i < 615 && i < points.length; i++) {
      const p = points[i]!;
      const moved = offsetM(p, 0, 1500);
      points[i] = { ...p, lat: moved.lat, lng: moved.lng };
    }
    return gpsRecording('run', points, now);
  },

  /** A valid-looking run, but Android reports a mock location provider. */
  runMocked: (now: number) =>
    gpsRecording('run', runAround(16).map((p) => ({ ...p, mocked: true })), now),

  /** 1.2 km in about 6 minutes. */
  runTooShort: (now: number) =>
    gpsRecording(
      'run',
      simulateTrack({
        path: TEMPELHOF_LOOP,
        startTs: 0,
        intervalS: 2,
        speedAt: steady(3.2, 17),
        distanceM: 1200,
        seed: 17,
      }),
      now,
    ),
} satisfies Record<string, (now: number) => GpsRecording>;

/** One location query every 3 minutes at `where(t)` (t = seconds since check-in). */
function pings(startTs: number, durationS: number, seed: number, where: (t: number) => LatLng): TrackPoint[] {
  const rand = mulberry32(seed);
  const out: TrackPoint[] = [];
  for (let t = 0; t <= durationS; t += 180) {
    const p = offsetM(where(t), (rand() - 0.5) * 50, (rand() - 0.5) * 50);
    out.push({
      lat: p.lat,
      lng: p.lng,
      ts: startTs + t * 1000 + Math.round(rand() * 4000),
      accuracy: Math.round(6 + rand() * 14),
      speed: null,
      mocked: false,
    });
  }
  return out;
}

function checkinRecording(now: number, durationS: number, seed: number, where: (t: number) => LatLng): CheckinRecording {
  const startedAt = startFor(now, durationS);
  return {
    kind: 'checkin',
    venue: TEST_PITCH,
    startedAt,
    endedAt: startedAt + durationS * 1000,
    pings: pings(startedAt, durationS, seed, where),
  };
}

const CAFE = offsetM(PITCH_CENTER, 180, -120);
const HOME = offsetM(PITCH_CENTER, -1400, 900);

export const CHECKIN_SCENARIOS = {
  /** 85 minutes of football on the pitch. */
  teamValid: (now: number) => checkinRecording(now, 85 * 60, 21, () => PITCH_CENTER),
  /** Checked in from a café 200 m away. */
  teamOutside: (now: number) => checkinRecording(now, 60 * 60, 22, () => CAFE),
  /** Checked in on the pitch, went home after 20 minutes, stopped later. */
  teamLeftEarly: (now: number) =>
    checkinRecording(now, 70 * 60, 23, (t) => (t < 20 * 60 ? PITCH_CENTER : HOME)),
} satisfies Record<string, (now: number) => CheckinRecording>;

export type GpsScenario = keyof typeof GPS_SCENARIOS;
export type CheckinScenario = keyof typeof CHECKIN_SCENARIOS;
