import { describe, expect, it } from 'vitest';

import { distanceToRingM, haversineM, offsetM, pathLengthM, pointInRing } from '../geo';
import type { LngLatRing } from '../types';

const PITCH: LngLatRing = [
  [13.4164, 52.4851],
  [13.4176, 52.4851],
  [13.4176, 52.4859],
  [13.4164, 52.4859],
  [13.4164, 52.4851],
];
const CENTER = { lat: 52.4855, lng: 13.417 };

describe('haversineM', () => {
  it('measures one degree of latitude as about 111.2 km', () => {
    expect(haversineM({ lat: 52, lng: 13 }, { lat: 53, lng: 13 })).toBeCloseTo(111_195, -1);
  });

  it('is 0 for the same point', () => {
    expect(haversineM(CENTER, CENTER)).toBe(0);
  });
});

describe('offsetM', () => {
  it('moves a point by the given meters', () => {
    expect(haversineM(CENTER, offsetM(CENTER, 300, 0))).toBeCloseTo(300, 0);
    expect(haversineM(CENTER, offsetM(CENTER, 0, 300))).toBeCloseTo(300, 0);
  });
});

describe('pathLengthM', () => {
  it('adds up the segments', () => {
    const b = offsetM(CENTER, 100, 0);
    const c = offsetM(b, 0, 50);
    expect(pathLengthM([CENTER, b, c])).toBeCloseTo(150, 0);
    expect(pathLengthM([CENTER])).toBe(0);
  });
});

describe('pointInRing / distanceToRingM', () => {
  it('detects points inside the pitch', () => {
    expect(pointInRing(CENTER, PITCH)).toBe(true);
    expect(distanceToRingM(CENTER, PITCH)).toBe(0);
  });

  it('works with open rings too', () => {
    expect(pointInRing(CENTER, PITCH.slice(0, 4))).toBe(true);
  });

  it('measures the distance to the nearest edge from outside', () => {
    // The pitch is about 89 m tall: the north edge is ~44.5 m from the center.
    const north = offsetM(CENTER, 44.5 + 20, 0);
    expect(pointInRing(north, PITCH)).toBe(false);
    expect(distanceToRingM(north, PITCH)).toBeCloseTo(20, 0);
  });

  it('measures to a corner when diagonal', () => {
    const corner = { lat: 52.4859, lng: 13.4176 };
    const outside = offsetM(corner, 30, 40);
    expect(distanceToRingM(outside, PITCH)).toBeCloseTo(50, 0);
  });
});
