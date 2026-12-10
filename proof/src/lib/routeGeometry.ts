import type { LatLng } from '@/data/types';

export interface MapRegion {
  latitude: number;
  longitude: number;
  latitudeDelta: number;
  longitudeDelta: number;
}

/** Smallest map span (degrees), so a short route is not zoomed in to one street. */
const MIN_DELTA = 0.004;

/** Map region that shows the whole route with some room around it. */
export function regionForRoute(points: readonly LatLng[], padding = 1.35): MapRegion | null {
  if (points.length < 2) return null;
  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLng = Infinity;
  let maxLng = -Infinity;
  for (const p of points) {
    minLat = Math.min(minLat, p.lat);
    maxLat = Math.max(maxLat, p.lat);
    minLng = Math.min(minLng, p.lng);
    maxLng = Math.max(maxLng, p.lng);
  }
  return {
    latitude: (minLat + maxLat) / 2,
    longitude: (minLng + maxLng) / 2,
    latitudeDelta: Math.max((maxLat - minLat) * padding, MIN_DELTA),
    longitudeDelta: Math.max((maxLng - minLng) * padding, MIN_DELTA),
  };
}

/**
 * Projects a route into a width x height box (y down), keeping its shape
 * (longitude shrinks with cos(latitude)) and centering it. For the drawing
 * that stands in for the map where there is no map (browser preview).
 */
export function projectRoute(
  points: readonly LatLng[],
  width: number,
  height: number,
  margin = 12,
): { x: number; y: number }[] {
  const region = regionForRoute(points, 1);
  if (!region) return [];
  const kx = Math.cos((region.latitude * Math.PI) / 180);
  const spanX = Math.max(region.longitudeDelta * kx, 1e-9);
  const spanY = Math.max(region.latitudeDelta, 1e-9);
  const scale = Math.min((width - 2 * margin) / spanX, (height - 2 * margin) / spanY);
  const cx = width / 2;
  const cy = height / 2;
  return points.map((p) => ({
    x: cx + (p.lng - region.longitude) * kx * scale,
    y: cy - (p.lat - region.latitude) * scale,
  }));
}
