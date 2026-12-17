import { describe, expect, it } from 'vitest';

import { OVERPASS_ANSWER as ANSWER } from '@/verification/__tests__/fixtures/overpass';
import { parseVenues } from '@/verification/osm';

import { buildVenueQuery, sortByDistance } from '../overpass';

describe('sortByDistance', () => {
  it('puts the pitch you stand on first', () => {
    const sorted = sortByDistance(parseVenues(ANSWER), { lat: 52.4855, lng: 13.417 });
    expect(sorted[0]).toMatchObject({ osmId: 'way/101', distanceM: 0 });
    expect(sorted[1]!.distanceM).toBeGreaterThan(0);
  });
});

describe('buildVenueQuery', () => {
  it('asks for pitches and sports centres around the position', () => {
    const q = buildVenueQuery({ lat: 52.4855, lng: 13.417 }, 500);
    expect(q).toContain('around:500,52.485500,13.417000');
    expect(q).toContain('pitch|sports_centre');
    expect(q).toContain('out tags geom;');
  });
});
