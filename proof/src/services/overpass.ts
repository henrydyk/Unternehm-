import type { NewVenue } from '@/data/DataStore';
import type { LatLng } from '@/data/types';
import { distanceToRingM } from '@/verification/geo';
import { OVERPASS_ENDPOINT, parseVenues, VENUE_TAG_FILTER } from '@/verification/osm';
import { RULES } from '@/verification/rules';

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

export function buildVenueQuery(center: LatLng, radiusM: number): string {
  const around = `around:${Math.round(radiusM)},${center.lat.toFixed(6)},${center.lng.toFixed(6)}`;
  const filter = VENUE_TAG_FILTER;
  return `[out:json][timeout:20];(way${filter}(${around});relation${filter}(${around}););out tags geom;`;
}

/** Venues sorted by distance; the ones you are standing on come first. */
export function sortByDistance(venues: NewVenue[], position: LatLng): NearbyVenue[] {
  return venues
    .map((v) => ({ ...v, distanceM: distanceToRingM(position, v.polygon) }))
    .sort((a, b) => a.distanceM - b.distanceM);
}

/** Pitches and sports centres within 500 m. Throws OverpassError when offline. */
export async function findVenuesNear(
  position: LatLng,
  radiusM: number = RULES.checkin.venueSearchRadiusM,
): Promise<NearbyVenue[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(OVERPASS_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
      body: `data=${encodeURIComponent(buildVenueQuery(position, radiusM))}`,
      signal: controller.signal,
    });
    if (!response.ok) throw new OverpassError(`Overpass answered ${response.status}`);
    return sortByDistance(parseVenues(await response.json()), position);
  } catch (error) {
    if (error instanceof OverpassError) throw error;
    throw new OverpassError(error instanceof Error ? error.message : 'network error');
  } finally {
    clearTimeout(timer);
  }
}
