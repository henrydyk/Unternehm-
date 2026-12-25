import { describe, expect, it } from 'vitest';

import type { FeedItem, PostVisibility, Sport } from '@/data/types';

import { formatOneDecimal, monthRecap } from '../recap';

function item(
  id: string,
  createdAt: string,
  sport: Sport,
  durationS: number,
  distanceM: number | null,
  visibility: PostVisibility = 'friends',
): FeedItem {
  return { post: { id, createdAt, visibility }, activity: { sport, durationS, distanceM } } as unknown as FeedItem;
}

describe('month recap', () => {
  const items = [
    item('run1', '2026-12-03T07:00:00Z', 'run', 1800, 6000),
    item('ride', '2026-12-03T17:00:00Z', 'ride', 3600, 25000),
    item('gym', '2026-12-10T18:00:00Z', 'gym', 3000, null, 'private'),
    item('run2', '2026-12-24T23:30:00Z', 'run', 2400, 8000, 'public'), // 25 Dec in Berlin
    item('nov', '2026-11-30T10:00:00Z', 'run', 1200, 4000),
  ];

  it('adds up proofs, days, distance and time of the month', () => {
    const r = monthRecap(items, '2026-12');
    expect(r.proofs).toBe(4);
    expect(r.days).toBe(3);
    expect(r.distanceM).toBe(39000);
    expect(r.durationS).toBe(10800);
    expect(r.bySport).toEqual({ run: 2, ride: 1, hike: 0, gym: 1, swim: 0, team: 0, climb: 0 });
  });

  it('leaves "Nur ich" photos out, newest first', () => {
    expect(monthRecap(items, '2026-12').photos.map((i) => i.post.id)).toEqual(['run2', 'ride', 'run1']);
  });

  it('is empty for a month without proofs', () => {
    const r = monthRecap(items, '2026-10');
    expect(r.proofs).toBe(0);
    expect(r.photos).toEqual([]);
  });

  it('writes one decimal with a comma', () => {
    expect(formatOneDecimal(39)).toBe('39,0');
    expect(formatOneDecimal(12.46)).toBe('12,5');
  });
});
