import { describe, expect, it } from 'vitest';

import { projectRoute, regionForRoute } from '../routeGeometry';

const route = [
  { lat: 52.47, lng: 13.4 },
  { lat: 52.48, lng: 13.42 },
  { lat: 52.475, lng: 13.43 },
];

describe('regionForRoute', () => {
  it('centers on the route with padding', () => {
    const r = regionForRoute(route)!;
    expect(r.latitude).toBeCloseTo(52.475, 6);
    expect(r.longitude).toBeCloseTo(13.415, 6);
    expect(r.latitudeDelta).toBeCloseTo(0.01 * 1.35, 6);
    expect(r.longitudeDelta).toBeCloseTo(0.03 * 1.35, 6);
  });

  it('never zooms in closer than a few streets', () => {
    const r = regionForRoute([
      { lat: 52.47, lng: 13.4 },
      { lat: 52.4701, lng: 13.4001 },
    ])!;
    expect(r.latitudeDelta).toBe(0.004);
    expect(r.longitudeDelta).toBe(0.004);
  });

  it('needs at least two points', () => {
    expect(regionForRoute([{ lat: 1, lng: 1 }])).toBeNull();
  });
});

describe('projectRoute', () => {
  it('fits the route into the box, north up', () => {
    const pts = projectRoute(route, 300, 200, 10);
    for (const p of pts) {
      expect(p.x).toBeGreaterThanOrEqual(10 - 1e-9);
      expect(p.x).toBeLessThanOrEqual(290 + 1e-9);
      expect(p.y).toBeGreaterThanOrEqual(10 - 1e-9);
      expect(p.y).toBeLessThanOrEqual(190 + 1e-9);
    }
    // The northernmost point is drawn highest (smallest y).
    expect(pts[1]!.y).toBeLessThan(pts[0]!.y);
    // West to east = left to right.
    expect(pts[0]!.x).toBeLessThan(pts[2]!.x);
  });

  it('keeps the shape: 1 km east is as long as 1 km north', () => {
    const lat = 52.5;
    const dLat = 1000 / 111_320;
    const dLng = dLat / Math.cos((lat * Math.PI) / 180);
    const [a, b, c] = projectRoute(
      [
        { lat, lng: 13 },
        { lat: lat + dLat, lng: 13 },
        { lat, lng: 13 + dLng },
      ],
      400,
      400,
      0,
    );
    expect(Math.abs(b!.y - a!.y)).toBeCloseTo(Math.abs(c!.x - a!.x), 0);
  });
});
