import type { NewVenue } from '@/data/DataStore';
import type { LatLng, LngLatRing } from '@/data/types';
import { distanceToRingM } from '@/verification/geo';
import { RULES } from '@/verification/rules';

/**
 * Sports pitches from OpenStreetMap via the Overpass API (no account needed).
 * Data © OpenStreetMap contributors, ODbL.
 */

const ENDPOINT = 'https://overpass-api.de/api/interpreter';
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
  const filter = '["leisure"~"^(pitch|sports_centre)$"]';
  return `[out:json][timeout:20];(way${filter}(${around});relation${filter}(${around}););out tags geom;`;
}

interface OverpassPoint {
  lat: number;
  lon: number;
}
interface OverpassMember {
  type: string;
  role?: string;
  geometry?: OverpassPoint[];
}
interface OverpassElement {
  type: string;
  id: number;
  tags?: Record<string, string>;
  geometry?: OverpassPoint[];
  members?: OverpassMember[];
}

/** A closed ring with at least 3 corners, or null. */
function toRing(geometry: OverpassPoint[] | undefined): LngLatRing | null {
  const points = (geometry ?? []).filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lon));
  if (points.length < 3) return null;
  const ring: LngLatRing = points.map((p) => [p.lon, p.lat]);
  const first = ring[0]!;
  const last = ring[ring.length - 1]!;
  if (first[0] !== last[0] || first[1] !== last[1]) ring.push([first[0], first[1]]);
  return ring.length >= 4 ? ring : null;
}

/** Rough area, only to pick the biggest outer ring of a multipolygon. */
function ringArea(ring: LngLatRing): number {
  let sum = 0;
  for (let i = 1; i < ring.length; i++) {
    const [x1, y1] = ring[i - 1]!;
    const [x2, y2] = ring[i]!;
    sum += x1 * y2 - x2 * y1;
  }
  return Math.abs(sum / 2);
}

/** Turns an Overpass JSON answer into venues. Unusable shapes are skipped. */
export function parseVenues(json: unknown): NewVenue[] {
  const elements = (json as { elements?: OverpassElement[] } | null)?.elements;
  if (!Array.isArray(elements)) return [];
  const venues: NewVenue[] = [];
  for (const el of elements) {
    let polygon: LngLatRing | null = null;
    if (el.type === 'way') {
      polygon = toRing(el.geometry);
    } else if (el.type === 'relation') {
      // Multipolygon: use the largest closed outer way.
      const outers = (el.members ?? [])
        .filter((m) => m.type === 'way' && (m.role === 'outer' || m.role === ''))
        .map((m) => toRing(m.geometry))
        .filter((r): r is LngLatRing => r !== null);
      polygon = outers.sort((a, b) => ringArea(b) - ringArea(a))[0] ?? null;
    }
    if (!polygon) continue;
    venues.push({
      osmId: `${el.type}/${el.id}`,
      name: el.tags?.name?.trim() || null,
      sport: el.tags?.sport?.split(';')[0]?.trim() || null,
      polygon,
    });
  }
  return venues;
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
    const response = await fetch(ENDPOINT, {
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
