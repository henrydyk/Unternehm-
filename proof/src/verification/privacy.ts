import { haversineM, interpolate, pathLengthM } from './geo.ts';
import { RULES } from './rules.ts';
import type { LatLng } from './types.ts';

/**
 * Cuts `trimM` meters off both ends of a route, measured along the route
 * (not as the crow flies). Returns [] if nothing is left.
 */
export function trimRoute(points: readonly LatLng[], trimM: number = RULES.privacy.trimEachEndM): LatLng[] {
  const total = pathLengthM(points);
  if (points.length < 2 || total <= 2 * trimM) return [];
  const startAt = trimM;
  const endAt = total - trimM;

  const out: LatLng[] = [];
  let walked = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!;
    const b = points[i]!;
    const d = haversineM(a, b);
    const segStart = walked;
    const segEnd = walked + d;
    if (segEnd >= startAt && segStart <= endAt && d > 0) {
      const from = Math.max(startAt, segStart);
      const to = Math.min(endAt, segEnd);
      if (out.length === 0) out.push(interpolate(a, b, (from - segStart) / d));
      const end = to === segEnd ? { lat: b.lat, lng: b.lng } : interpolate(a, b, (to - segStart) / d);
      const last = out[out.length - 1]!;
      if (end.lat !== last.lat || end.lng !== last.lng) out.push(end);
    }
    walked = segEnd;
    if (walked >= endAt) break;
  }
  return out;
}

/** Keeps a point only every `spacingM` meters (plus the last one). */
export function thinRoute(points: readonly LatLng[], spacingM: number = RULES.privacy.publicPointSpacingM): LatLng[] {
  const first = points[0];
  if (!first) return [];
  const out: LatLng[] = [{ lat: first.lat, lng: first.lng }];
  for (let i = 1; i < points.length; i++) {
    const p = points[i]!;
    const isLast = i === points.length - 1;
    // Tiny tolerance: points exactly `spacingM` apart must not be lost to rounding.
    if (isLast || haversineM(out[out.length - 1]!, p) >= spacingM - 1e-6) out.push({ lat: p.lat, lng: p.lng });
  }
  return out;
}

/**
 * The route friends may see: 300 m cut at both ends. Routes shorter than
 * 1 km get no map at all (null), only the stats.
 */
export function publicRoute(points: readonly LatLng[]): LatLng[] | null {
  if (pathLengthM(points) < RULES.privacy.minRouteForMapM) return null;
  const trimmed = trimRoute(points);
  return trimmed.length >= 2 ? thinRoute(trimmed) : null;
}
