import type { NewVenue } from '@/data/DataStore';
import type { LatLng } from '@/data/types';
import { distanceToRingM } from '@/verification/geo';
import { OVERPASS_ENDPOINT, parseVenues, VENUE_TAG_FILTERS, venueFitsSport } from '@/verification/osm';
import { RULES, type CheckinSport } from '@/verification/rules';

export { parseVenues } from '@/verification/osm';

/**
 * Sports pitches from OpenStreetMap via the Overpass API (no account needed).
 * Data © OpenStreetMap contributors, ODbL.
 */

const TIMEOUT_MS = 20_000;

export interface NearbyVenue extends NewVenue {
  /** 0 if you are on it, else meters to its edge. */
  distanceM: number;
}

export class OverpassError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'OverpassError';
  }
}

export function buildVenueQuery(center: LatLng, radiusM: number, sport: CheckinSport = 'team'): string {
  const around = `around:${Math.round(radiusM)},${center.lat.toFixed(6)},${center.lng.toFixed(6)}`;
  const filter = VENUE_TAG_FILTERS[sport];
  return `[out:json][timeout:20];(way${filter}(${around});relation${filter}(${around}););out tags geom;`;
}

/** Venues sorted by distance; the ones you are standing on come first. */
export function sortByDistance(venues: NewVenue[], position: LatLng): NearbyVenue[] {
  return venues
    .map((v) => ({ ...v, distanceM: distanceToRingM(position, v.polygon) }))
    .sort((a, b) => a.distanceM - b.distanceM);
}

/** Pitches and sports centres (or climbing gyms) within 500 m. Throws OverpassError when offline. */
export async function findVenuesNear(
  position: LatLng,
  sport: CheckinSport = 'team',
  radiusM: number = RULES.checkin.venueSearchRadiusM,
): Promise<NearbyVenue[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(OVERPASS_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
      body: `data=${encodeURIComponent(buildVenueQuery(position, radiusM, sport))}`,
      signal: controller.signal,
    });
    if (!response.ok) throw new OverpassError(`Overpass answered ${response.status}`);
    const venues = parseVenues(await response.json()).filter((v) => venueFitsSport(sport, v.sports ?? []));
    return sortByDistance(venues, position);
  } catch (error) {
    if (error instanceof OverpassError) throw error;
    throw new OverpassError(error instanceof Error ? error.message : 'network error');
  } finally {
    clearTimeout(timer);
  }
}
