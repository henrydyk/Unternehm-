import { describe, expect, it } from 'vitest';

import { buildVenueQuery, parseVenues, sortByDistance } from '../overpass';

/** Shape of a real Overpass answer for `out tags geom;`. */
const ANSWER = {
  version: 0.6,
  elements: [
    {
      type: 'way',
      id: 101,
      tags: { leisure: 'pitch', sport: 'soccer', name: 'Bolzplatz' },
      geometry: [
        { lat: 52.4851, lon: 13.4164 },
        { lat: 52.4851, lon: 13.4176 },
        { lat: 52.4859, lon: 13.4176 },
        { lat: 52.4859, lon: 13.4164 },
        { lat: 52.4851, lon: 13.4164 },
      ],
    },
    {
      // open ring, several sports
      type: 'way',
      id: 102,
      tags: { leisure: 'pitch', sport: 'basketball;volleyball' },
      geometry: [
        { lat: 52.488, lon: 13.42 },
        { lat: 52.488, lon: 13.4205 },
        { lat: 52.4883, lon: 13.4205 },
      ],
    },
    {
      // a line, not an area
      type: 'way',
      id: 103,
      tags: { leisure: 'pitch' },
      geometry: [
        { lat: 52.49, lon: 13.42 },
        { lat: 52.4901, lon: 13.4201 },
      ],
    },
    {
      type: 'relation',
      id: 201,
      tags: { leisure: 'sports_centre', name: 'Sporthalle' },
      members: [
        {
          type: 'way',
          role: 'outer',
          geometry: [
            { lat: 52.48, lon: 13.41 },
            { lat: 52.48, lon: 13.412 },
            { lat: 52.481, lon: 13.412 },
            { lat: 52.481, lon: 13.41 },
            { lat: 52.48, lon: 13.41 },
          ],
        },
        {
          type: 'way',
          role: 'inner',
          geometry: [
            { lat: 52.4802, lon: 13.4102 },
            { lat: 52.4802, lon: 13.4104 },
            { lat: 52.4804, lon: 13.4104 },
            { lat: 52.4802, lon: 13.4102 },
          ],
        },
      ],
    },
  ],
};

describe('parseVenues', () => {
  const venues = parseVenues(ANSWER);

  it('turns ways and multipolygons into venues and skips lines', () => {
    expect(venues.map((v) => v.osmId)).toEqual(['way/101', 'way/102', 'relation/201']);
  });

  it('keeps name and the first sport', () => {
    expect(venues[0]).toMatchObject({ name: 'Bolzplatz', sport: 'soccer' });
    expect(venues[1]).toMatchObject({ name: null, sport: 'basketball' });
    expect(venues[2]).toMatchObject({ name: 'Sporthalle', sport: null });
  });

  it('stores closed GeoJSON rings ([lng, lat])', () => {
    expect(venues[0]!.polygon[0]).toEqual([13.4164, 52.4851]);
    const open = venues[1]!.polygon;
    expect(open).toHaveLength(4);
    expect(open[open.length - 1]).toEqual(open[0]);
  });

  it('uses the outer ring of a multipolygon', () => {
    expect(venues[2]!.polygon).toHaveLength(5);
    expect(venues[2]!.polygon[1]).toEqual([13.412, 52.48]);
  });

  it('survives garbage', () => {
    expect(parseVenues(null)).toEqual([]);
    expect(parseVenues({ elements: 'nope' })).toEqual([]);
  });
});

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
