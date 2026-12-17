import { distanceToRingM } from './geo.ts';
import type { RejectReason } from './reasons.ts';
import { RULES } from './rules.ts';
import type { LngLatRing, TrackPoint } from './types.ts';

export interface CheckinPingResult {
  inside: boolean;
  /** 0 if on the pitch, else meters to its edge. */
  distanceM: number;
  /** Too inaccurate to tell (indoors, no GPS fix yet). */
  inaccurate: boolean;
}

/** Is this fix on the pitch (with the 30 m tolerance)? */
export function checkPing(ping: TrackPoint, venue: LngLatRing): CheckinPingResult {
  const rules = RULES.checkin;
  const distanceM = distanceToRingM(ping, venue);
  const inaccurate = ping.accuracy === null || ping.accuracy > rules.maxAccuracyM;
  return { inside: !inaccurate && distanceM <= rules.toleranceM, distanceM, inaccurate };
}

export interface CheckinInput {
  venue: LngLatRing;
  /** Location queries during the session; the first one is the check-in. */
  pings: readonly TrackPoint[];
  /** Unix epoch milliseconds. */
  startedAt: number;
  endedAt: number;
}

export interface CheckinVerification {
  ok: boolean;
  reasons: RejectReason[];
  durationS: number;
  /** Queries we expect for this duration (one every 3 min, plus the check-in). */
  expectedPings: number;
  /** Queries that count (closer ones are merged). */
  countedPings: number;
  insidePings: number;
  /** 0..1, missing queries count as "not on the pitch". */
  insideShare: number;
}

/**
 * Checks a team sport session. Missing queries (app closed, phone off) count
 * against the session, otherwise you could check in and walk home.
 */
export function verifyCheckin(input: CheckinInput): CheckinVerification {
  const rules = RULES.checkin;
  const durationS = Math.max(0, Math.round((input.endedAt - input.startedAt) / 1000));
  const tolerance = 60_000;
  const pings = input.pings
    .filter((p) => p.ts >= input.startedAt - tolerance && p.ts <= input.endedAt + tolerance)
    .sort((a, b) => a.ts - b.ts);

  // Pings closer together than 80 % of the interval are merged, so tapping
  // "refresh" often cannot make up for missing queries.
  const minSpacingMs = rules.sampleIntervalS * 1000 * 0.8;
  const counted: TrackPoint[] = [];
  for (const p of pings) {
    const last = counted[counted.length - 1];
    if (!last || p.ts - last.ts >= minSpacingMs) counted.push(p);
  }

  const expectedPings = Math.floor(durationS / rules.sampleIntervalS) + 1;
  const insidePings = counted.filter((p) => checkPing(p, input.venue).inside).length;
  const insideShare = insidePings / Math.max(expectedPings, counted.length, 1);

  const reasons: RejectReason[] = [];
  const first = pings[0];
  if (input.pings.some((p) => p.mocked)) {
    reasons.push({ code: 'mocked_location' });
  } else if (!first) {
    reasons.push({ code: 'no_signal' });
  } else {
    const checkIn = checkPing(first, input.venue);
    if (!checkIn.inside) reasons.push({ code: 'checkin_outside', distanceM: Math.round(checkIn.distanceM) });
    if (durationS < rules.minDurationS) {
      reasons.push({ code: 'session_too_short', durationS, minDurationS: rules.minDurationS });
    }
    if (insideShare < rules.minInsideShare) {
      reasons.push({
        code: 'inside_share_low',
        sharePct: Math.round(insideShare * 100),
        minPct: Math.round(rules.minInsideShare * 100),
      });
    }
  }

  return {
    ok: reasons.length === 0,
    reasons,
    durationS,
    expectedPings,
    countedPings: counted.length,
    insidePings,
    insideShare,
  };
}
