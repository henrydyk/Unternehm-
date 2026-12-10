import { describe, expect, it } from 'vitest';

import { TEMPELHOF_LOOP } from '../../dev/testRoutes';
import { haversineM, offsetM, pathLengthM } from '../geo';
import { publicRoute, thinRoute, trimRoute } from '../privacy';

const START = { lat: 52.47, lng: 13.4 };

/** A straight line north, one point every `stepM` meters. */
function line(lengthM: number, stepM = 25) {
  const points = [START];
  for (let d = stepM; d <= lengthM; d += stepM) points.push(offsetM(START, d, 0));
  return points;
}

describe('trimRoute (300 m privacy cut)', () => {
  it('cuts exactly 300 m at both ends, measured along the route', () => {
    const route = line(2000);
    const trimmed = trimRoute(route);
    expect(pathLengthM(trimmed)).toBeCloseTo(1400, 0);
    expect(haversineM(START, trimmed[0]!)).toBeCloseTo(300, 0);
    expect(haversineM(route[route.length - 1]!, trimmed[trimmed.length - 1]!)).toBeCloseTo(300, 0);
  });

  it('measures along the path, not as the crow flies', () => {
    // A loop that ends where it starts: home stays hidden at both ends.
    const trimmed = trimRoute(TEMPELHOF_LOOP);
    expect(pathLengthM(trimmed)).toBeCloseTo(pathLengthM(TEMPELHOF_LOOP) - 600, 0);
    const home = TEMPELHOF_LOOP[0]!;
    expect(haversineM(home, trimmed[0]!)).toBeGreaterThan(250);
    expect(haversineM(home, trimmed[trimmed.length - 1]!)).toBeGreaterThan(250);
  });

  it('cuts in the middle of a segment when needed', () => {
    // Points at 0, 400, 800 and 1200 m: both cuts fall inside a segment.
    const trimmed = trimRoute(line(1200, 400));
    expect(haversineM(START, trimmed[0]!)).toBeCloseTo(300, 0);
    expect(pathLengthM(trimmed)).toBeCloseTo(600, 0);
    expect(trimmed).toHaveLength(4);
  });

  it('returns nothing if the route is not longer than 600 m', () => {
    expect(trimRoute(line(600))).toEqual([]);
    expect(trimRoute([START])).toEqual([]);
  });
});

describe('publicRoute', () => {
  it('shows no map for routes under 1 km', () => {
    expect(publicRoute(line(975))).toBeNull();
  });

  it('returns the trimmed route for longer ones', () => {
    const route = publicRoute(line(1500, 5));
    expect(route).not.toBeNull();
    expect(pathLengthM(route!)).toBeCloseTo(900, -1);
    expect(haversineM(START, route![0]!)).toBeCloseTo(300, 0);
  });
});

describe('thinRoute', () => {
  it('keeps one point every 10 m plus the last one', () => {
    const thinned = thinRoute(line(100, 2));
    expect(thinned).toHaveLength(11);
    expect(thinned[thinned.length - 1]).toEqual(offsetM(START, 100, 0));
  });
});
