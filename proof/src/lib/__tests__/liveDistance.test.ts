import { describe, expect, it } from 'vitest';

import type { TrackPoint } from '@/data/types';
import { offsetM } from '@/verification/geo';

import { addFix, emptyLiveDistance } from '../liveDistance';

const A = { lat: 52.47, lng: 13.4 };
const fix = (northM: number, ts: number, accuracy = 8): TrackPoint => ({
  ...offsetM(A, northM, 0),
  ts,
  accuracy,
  speed: null,
  mocked: false,
});

describe('addFix', () => {
  it('adds plausible steps and skips inaccurate or too fast ones', () => {
    let s = emptyLiveDistance();
    s = addFix(s, fix(0, 0), 'run');
    s = addFix(s, fix(15, 5_000), 'run'); // 10.8 km/h
    s = addFix(s, fix(20, 6_000), 'run'); // too soon, ignored
    s = addFix(s, fix(500, 10_000, 80), 'run'); // inaccurate, ignored
    expect(s.distanceM).toBeCloseTo(15, 0);
    s = addFix(s, fix(215, 15_000), 'run'); // 200 m in 10 s = 72 km/h: not counted
    expect(s.distanceM).toBeCloseTo(15, 0);
    expect(s.last?.ts).toBe(15_000);
  });
});
