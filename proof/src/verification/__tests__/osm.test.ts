import { describe, expect, it } from 'vitest';

import { buildVenueByIdQuery, isOsmId, parseVenues } from '../osm';
import { OVERPASS_ANSWER as ANSWER } from './fixtures/overpass';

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

describe('OSM ids', () => {
  it('accepts ways and relations only', () => {
    expect(isOsmId('way/101')).toBe(true);
    expect(isOsmId('relation/201')).toBe(true);
    expect(isOsmId('node/1')).toBe(false);
    expect(isOsmId('way/1);out;')).toBe(false);
    expect(isOsmId(101)).toBe(false);
  });

  it('asks Overpass for exactly one object', () => {
    expect(buildVenueByIdQuery('way/101')).toBe(
      '[out:json][timeout:10];way(101)["leisure"~"^(pitch|sports_centre)$"];out tags geom;',
    );
    expect(buildVenueByIdQuery('relation/007')).toContain('relation(7)[');
    expect(() => buildVenueByIdQuery('way/1;out')).toThrow();
  });
});
