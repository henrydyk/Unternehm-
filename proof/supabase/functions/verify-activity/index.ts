/**
 * verify-activity: the binding check of a finished activity.
 *
 * The app sends what it recorded (GPS fixes, a workout, or check-in pings).
 * This function judges it with the same code the app uses for its preview
 * (src/verification, copied to ../_shared/verification), but with the
 * server's clock and the pitch as OpenStreetMap knows it. Only this function
 * writes activities and raw tracks; the app cannot.
 */
import { withSupabase } from '@supabase/server';

import {
  buildVenueByIdQuery,
  OVERPASS_ENDPOINT,
  parseVenues,
  venueFitsSport,
  type VenueInput,
} from '../_shared/verification/osm.ts';
import type { CheckinSport } from '../_shared/verification/rules.ts';
import { evaluateSubmission, parseActivitySubmission } from '../_shared/verification/submission.ts';
import type { LngLatRing } from '../_shared/verification/types.ts';

// Loose type on purpose: the generated database types are not part of this repo.
// deno-lint-ignore no-explicit-any
type Admin = any;

const OVERPASS_TIMEOUT_MS = 12_000;

const fail = (status: number, error: string, detail?: string) =>
  Response.json(detail ? { error, detail } : { error }, { status });

type VenueLookup = { kind: 'known'; id: string; polygon: LngLatRing } | { kind: 'unknown' } | { kind: 'unreachable' };

async function fetchVenueFromOsm(osmId: string, sport: CheckinSport): Promise<VenueInput | null | 'unreachable'> {
  try {
    const response = await fetch(OVERPASS_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'application/json',
      },
      body: `data=${encodeURIComponent(buildVenueByIdQuery(osmId, sport))}`,
      signal: AbortSignal.timeout(OVERPASS_TIMEOUT_MS),
    });
    if (!response.ok) {
      console.warn(`Overpass answered ${response.status} for ${osmId}`);
      return 'unreachable';
    }
    return (
      parseVenues(await response.json()).find((v) => v.osmId === osmId && venueFitsSport(sport, v.sports ?? [])) ?? null
    );
  } catch (error) {
    console.warn(`Overpass not reachable for ${osmId}:`, error);
    return 'unreachable';
  }
}

/**
 * The place as the server knows it: first the venues table (only this
 * function writes it, always from OpenStreetMap), then OpenStreetMap itself.
 * Climbing needs a place tagged for climbing or bouldering: a cached pitch
 * that is not is asked again (its tags may have changed), then refused.
 */
async function lookUpVenue(admin: Admin, osmId: string, sport: CheckinSport): Promise<VenueLookup> {
  const cached = await admin.from('venues').select('id, polygon, sports').eq('osm_id', osmId).maybeSingle();
  if (cached.error) throw cached.error;
  if (cached.data && venueFitsSport(sport, cached.data.sports ?? [])) {
    return { kind: 'known', id: cached.data.id, polygon: cached.data.polygon };
  }

  const venue = await fetchVenueFromOsm(osmId, sport);
  // Known, but not for this sport: never fall back to the phone's polygon.
  if (venue === 'unreachable') return cached.data ? { kind: 'unknown' } : { kind: 'unreachable' };
  if (venue === null) return { kind: 'unknown' };

  const saved = await admin
    .from('venues')
    .upsert(
      {
        osm_id: venue.osmId,
        name: venue.name,
        sport: venue.sport,
        sports: venue.sports ?? [],
        polygon: venue.polygon,
      },
      { onConflict: 'osm_id' },
    )
    .select('id')
    .single();
  if (saved.error) throw saved.error;
  return { kind: 'known', id: saved.data.id, polygon: venue.polygon };
}

export default {
  fetch: withSupabase({ auth: 'user' }, async (req, ctx) => {
    try {
      return await handle(req, ctx);
    } catch (error) {
      console.error('verify-activity failed:', error);
      return fail(500, 'server_error');
    }
  }),
};

// deno-lint-ignore no-explicit-any
async function handle(req: Request, ctx: any): Promise<Response> {
  if (req.method !== 'POST') return fail(405, 'method_not_allowed');
  const userId = ctx.userClaims?.id;
  if (!userId) return fail(401, 'not_signed_in');
  const admin: Admin = ctx.supabaseAdmin;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return fail(400, 'invalid_input', 'body is not JSON');
  }
  const parsed = parseActivitySubmission(body);
  if (!parsed.ok) return fail(400, 'invalid_input', parsed.error);
  const input = parsed.value;

  const profile = await admin.from('profiles').select('id').eq('id', userId).maybeSingle();
  if (profile.error) throw profile.error;
  if (!profile.data) return fail(403, 'no_profile');

  let venueId: string | null = null;
  let venuePolygon: LngLatRing | null | undefined;
  if (input.source === 'checkin') {
    const venue = await lookUpVenue(admin, input.venue.osmId, input.sport);
    if (venue.kind === 'known') {
      venueId = venue.id;
      venuePolygon = venue.polygon;
    } else if (venue.kind === 'unknown') {
      venuePolygon = null;
    } else {
      // OpenStreetMap is down: judge with the phone's polygon rather than
      // fail everyone's football session. Not cached, so it never becomes "known".
      console.warn(`Unverified pitch ${input.venue.osmId} used for user ${userId}`);
    }
  }

  const now = new Date();
  const v = evaluateSubmission(input, now.getTime(), venuePolygon);

  const inserted = await admin
    .from('activities')
    .insert({
      user_id: userId,
      sport: v.sport,
      source: v.source,
      started_at: new Date(v.startedAt).toISOString(),
      ended_at: new Date(v.endedAt).toISOString(),
      duration_s: v.durationS,
      distance_m: v.distanceM,
      avg_pace_s_per_km: v.avgPaceSPerKm,
      avg_heart_rate_bpm: v.avgHeartRateBpm,
      active_energy_kcal: v.activeEnergyKcal,
      status: v.ok ? 'verified' : 'rejected',
      reject_reasons: v.reasons,
      verified_at: v.ok ? now.toISOString() : null,
      venue_id: venueId,
    })
    .select()
    .single();
  if (inserted.error) throw inserted.error;
  const activity = inserted.data;

  // Raw fixes stay private (owner and server only) and are deleted after
  // 7 days by the cron job purge-expired-tracks.
  const tracks = [];
  if (v.rawFixes) tracks.push(admin.from('tracks_raw').insert({ activity_id: activity.id, points: v.rawFixes }));
  if (v.route) tracks.push(admin.from('tracks_public').insert({ activity_id: activity.id, polyline: v.route }));
  const results = await Promise.all(tracks);
  const trackError = results.find((r) => r.error)?.error;
  if (trackError) {
    await admin.from('activities').delete().eq('id', activity.id);
    throw trackError;
  }

  return Response.json({ activity }, { status: 201 });
}
