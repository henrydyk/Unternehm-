import type { LatLng, LngLatRing } from './types.ts';

/** Mean Earth radius (IUGG), meters. */
const EARTH_RADIUS_M = 6_371_008.8;
const RAD = Math.PI / 180;
const M_PER_DEG_LAT = EARTH_RADIUS_M * RAD;

/** Great-circle distance in meters. */
export function haversineM(a: LatLng, b: LatLng): number {
  const dLat = (b.lat - a.lat) * RAD;
  const dLng = (b.lng - a.lng) * RAD;
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Length of a polyline in meters. */
export function pathLengthM(points: readonly LatLng[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i++) total += haversineM(points[i - 1]!, points[i]!);
  return total;
}

/** Point a fraction `f` (0..1) of the way from a to b. Fine for short distances. */
export function interpolate(a: LatLng, b: LatLng, f: number): LatLng {
  return { lat: a.lat + (b.lat - a.lat) * f, lng: a.lng + (b.lng - a.lng) * f };
}

/** Moves a point by meters to the north and east. */
export function offsetM(p: LatLng, northM: number, eastM: number): LatLng {
  return {
    lat: p.lat + northM / M_PER_DEG_LAT,
    lng: p.lng + eastM / (M_PER_DEG_LAT * Math.cos(p.lat * RAD)),
  };
}

export function ringToLatLng(ring: LngLatRing): LatLng[] {
  return ring.map(([lng, lat]) => ({ lat, lng }));
}

/** Ray casting. The ring may be closed (first == last) or open. */
export function pointInRing(p: LatLng, ring: LngLatRing): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]!;
    const [xj, yj] = ring[j]!;
    const crosses = yi > p.lat !== yj > p.lat && p.lng < ((xj - xi) * (p.lat - yi)) / (yj - yi) + xi;
    if (crosses) inside = !inside;
  }
  return inside;
}

/**
 * Distance in meters from a point to the area of a ring: 0 if inside,
 * otherwise the distance to the nearest edge. Uses a local flat projection
 * around the point, which is exact enough for sports pitches.
 */
export function distanceToRingM(p: LatLng, ring: LngLatRing): number {
  if (ring.length === 0) return Infinity;
  if (ring.length >= 3 && pointInRing(p, ring)) return 0;

  const mPerDegLng = M_PER_DEG_LAT * Math.cos(p.lat * RAD);
  const toXY = ([lng, lat]: [number, number]) => ({
    x: (lng - p.lng) * mPerDegLng,
    y: (lat - p.lat) * M_PER_DEG_LAT,
  });

  let best = Infinity;
  for (let i = 0; i < ring.length; i++) {
    const a = toXY(ring[i]!);
    const b = toXY(ring[(i + 1) % ring.length]!);
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len2 = dx * dx + dy * dy;
    // Closest point on segment a-b to the origin (our point).
    const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, -(a.x * dx + a.y * dy) / len2));
    best = Math.min(best, Math.hypot(a.x + t * dx, a.y + t * dy));
  }
  return best;
}
