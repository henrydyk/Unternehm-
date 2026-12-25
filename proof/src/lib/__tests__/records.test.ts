import { describe, expect, it } from 'vitest';

import { formatRecordValue, recordLabels } from '../records';

describe('formatRecordValue', () => {
  it('formats meters, pace, speed and duration', () => {
    expect(formatRecordValue('longest_run', 10300)).toEqual({ value: '10,30', unit: 'km' });
    expect(formatRecordValue('fastest_run', 314)).toEqual({ value: '5:14', unit: '/km' });
    expect(formatRecordValue('fastest_ride', 134)).toEqual({ value: '26,9', unit: 'km/h' });
    expect(formatRecordValue('longest_gym', 3725)).toEqual({ value: '1:02:05' });
  });

  it('names the records', () => {
    expect(recordLabels(['longest_ride', 'fastest_ride'])).toEqual(['Längste Radtour', 'Schnellste Radtour']);
  });
});
