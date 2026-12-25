import type { CheckinSport } from './rules.ts';
import type { LngLatRing } from './types.ts';

/**
 * Sports pitches from OpenStreetMap (Overpass API, `out tags geom`).
 * The app uses this to list pitches nearby; the Edge Function uses it to look
 * up the pitch of a check-in itself instead of trusting the phone's polygon.
 * Data © OpenStreetMap contributors, ODbL.
 */

export const OVERPASS_ENDPOINT = 'https://overpass-api.de/api/interpreter';

/** A pitch as OpenStreetMap describes it. */
export interface VenueInput {
  /** "way/123" or "relation/456" */
  osmId: string;
  name: string | null;
  /** The first value of the `sport` tag (for display). */
  sport: string | null;
  /** All values of the `sport` tag. Only from OpenStreetMap; the phone's copy is not trusted. */
  sports?: string[];
  /** GeoJSON-style closed ring: [lng, lat][] */
  polygon: LngLatRing;
}

const OSM_ID = /^(way|relation)\/(\d{1,15})$/;

export function isOsmId(value: unknown): value is string {
  return typeof value === 'string' && OSM_ID.test(value);
}

/**
 * Places a check-in counts at. Team sport: any pitch or sports centre.
 * Climbing and bouldering: only places tagged for it (a climbing gym is mostly
 * a sports or fitness centre with sport=climbing; "bouldering" is a common
 * extra value). Overpass matches a substring, venueFitsSport() the exact value.
 */
export const VENUE_TAG_FILTERS: Record<CheckinSport, string> = {
  team: '["leisure"~"^(pitch|sports_centre)$"]',
  climb: '["leisure"~"^(pitch|sports_centre|fitness_centre)$"]["sport"~"climbing|bouldering"]',
};

/** Same rule as VENUE_TAG_FILTERS.climb, for venues already known (e.g. from the venues table). */
export function venueFitsSport(sport: CheckinSport, sports: readonly string[]): boolean {
  return sport === 'team' || sports.some((s) => s === 'climbing' || s === 'bouldering');
}

/** Overpass query for one place by its OSM id, e.g. "way/123". Empty answer if it does not fit the sport. */
export function buildVenueByIdQuery(osmId: string, sport: CheckinSport = 'team'): string {
  const match = OSM_ID.exec(osmId);
  if (!match) throw new Error(`not an OSM id: ${osmId}`);
  return `[out:json][timeout:10];${match[1]}(${Number(match[2])})${VENUE_TAG_FILTERS[sport]};out tags geom;`;
}

/** All values of a `sport` tag ("soccer;basketball" → ["soccer", "basketball"]). */
export function sportValues(tag: string | null | undefined): string[] {
  return (tag ?? '')
    .split(';')
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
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
export function parseVenues(json: unknown): VenueInput[] {
  const elements = (json as { elements?: OverpassElement[] } | null)?.elements;
  if (!Array.isArray(elements)) return [];
  const venues: VenueInput[] = [];
  for (const el of elements) {
    let polygon: LngLatRing | null = null;
    if (el.type === 'way') {
      polygon = toRing(el.geometry);
    } else if (el.type === 'relation') {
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
      sport: sportValues(el.tags?.sport)[0] ?? null,
      sports: sportValues(el.tags?.sport),
      polygon,
    });
  }
  return venues;
}
