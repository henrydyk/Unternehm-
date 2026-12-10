import { describe, expect, it } from 'vitest';

import { verifyGpsActivity } from '../../verification/gps';
import { simulateTrack, TEMPELHOF_LOOP } from '../../dev/testRoutes';
import { addClockSample, toFixClock } from '../fixClock';

describe('fix clock', () => {
  it('leaves times alone without samples', () => {
    expect(toFixClock([], 1_000)).toBe(1_000);
  });

  it('uses the median, so one cached fix does not shift the window', () => {
    let samples: number[] = [];
    samples = addClockSample(samples, 10_400, 10_000);
    samples = addClockSample(samples, 11_300, 11_000);
    samples = addClockSample(samples, 90_000, 2_000); // an old, cached fix
    expect(toFixClock(samples, 50_000)).toBe(49_600);
  });

  it('keeps only the latest samples', () => {
    let samples: number[] = [];
    for (let i = 0; i < 100; i++) samples = addClockSample(samples, i, 0);
    expect(samples).toHaveLength(31);
    expect(samples[0]).toBe(69);
  });

  it('rescues a run when the phone clock is an hour ahead of GPS time', () => {
    const skew = 60 * 60_000;
    const startedAtGps = 1_700_000_000_000;
    const points = simulateTrack({ path: TEMPELHOF_LOOP, startTs: startedAtGps, intervalS: 2, speedAt: () => 3.1, seed: 7 });
    const last = points[points.length - 1]?.ts ?? startedAtGps;
    const phoneStart = startedAtGps + skew;
    const phoneEnd = last + skew + 500;

    const naive = verifyGpsActivity({ sport: 'run', startedAt: phoneStart, endedAt: phoneEnd, points });
    expect(naive.ok).toBe(false);

    const samples = points.slice(-40).reduce<number[]>((s, p) => addClockSample(s, p.ts + skew + 300, p.ts), []);
    const fixed = verifyGpsActivity({
      sport: 'run',
      startedAt: toFixClock(samples, phoneStart),
      endedAt: toFixClock(samples, phoneEnd),
      points,
    });
    expect(fixed.ok).toBe(true);
  });
});
