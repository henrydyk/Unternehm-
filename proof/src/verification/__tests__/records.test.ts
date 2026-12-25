import { describe, expect, it } from 'vitest';

import { newRecords, personalBests, recordValue, type RecordActivity } from '../records.ts';

const run = (distanceM: number, durationS: number): RecordActivity => ({
  sport: 'run',
  distanceM,
  durationS,
  avgPaceSPerKm: Math.round(durationS / (distanceM / 1000)),
});
const gym = (durationS: number): RecordActivity => ({ sport: 'gym', distanceM: null, durationS, avgPaceSPerKm: null });

describe('newRecords', () => {
  it('the first proof of a sport sets no record', () => {
    expect(newRecords([], run(10_000, 3000))).toEqual([]);
    expect(newRecords([gym(3600)], run(10_000, 3000))).toEqual([]);
  });

  it('longer and faster than every earlier proof', () => {
    const earlier = [run(10_300, 3302), run(5100, 1600)]; // 5:21 and 5:14 /km
    expect(newRecords(earlier, run(12_000, 3600))).toEqual(['longest_run', 'fastest_run']); // 5:00 /km
    expect(newRecords(earlier, run(8420, 2671))).toEqual([]); // 5:17 /km
    expect(newRecords(earlier, run(5000, 1550))).toEqual(['fastest_run']); // 5:10 /km
  });

  it('a tie is no record', () => {
    expect(newRecords([run(5000, 1500)], run(5000, 1500))).toEqual([]);
    expect(newRecords([gym(3600)], gym(3600))).toEqual([]);
    expect(newRecords([gym(3600)], gym(3601))).toEqual(['longest_gym']);
  });

  it('pace counts from 2 km only, on both sides', () => {
    expect(recordValue('fastest_run', run(1500, 300))).toBeNull();
    expect(newRecords([run(1500, 300)], run(2500, 800))).toEqual(['longest_run']);
  });

  it('rides compare the same way', () => {
    const ride = (distanceM: number, durationS: number): RecordActivity => ({
      ...run(distanceM, durationS),
      sport: 'ride',
    });
    expect(newRecords([ride(21_400, 2950)], ride(32_600, 4360))).toEqual(['longest_ride', 'fastest_ride']);
  });
});

describe('personalBests', () => {
  it('best proof per kind, ties to the earlier one', () => {
    const items = [
      { id: 'a', activity: run(10_300, 3302) },
      { id: 'b', activity: run(5100, 1600) },
      { id: 'c', activity: run(5000, 1568) }, // same pace as b, later
      { id: 'd', activity: gym(3700) },
    ];
    const bests = personalBests(items, (i) => i.activity);
    expect(bests.map((b) => [b.kind, b.item.id, b.value])).toEqual([
      ['longest_run', 'a', 10_300],
      ['fastest_run', 'b', 314],
      ['longest_gym', 'd', 3700],
    ]);
  });
});
