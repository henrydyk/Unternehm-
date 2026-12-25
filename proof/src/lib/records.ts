import type { RecordKind } from '@/data/types';
import { t } from '@/i18n';

import { formatDuration, formatKm, formatMeters, formatPace, formatSpeedKmh } from './format';

/** "10,30 km", "5:14 /km", "26,9 km/h" or "1:02:03" for a personal best. */
export function formatRecordValue(kind: RecordKind, value: number): { value: string; unit?: string } {
  switch (kind) {
    case 'longest_run':
    case 'longest_ride':
    case 'longest_hike':
      return { value: formatKm(value), unit: t.units.km };
    case 'longest_swim':
      return { value: formatMeters(value), unit: t.units.m };
    case 'fastest_run':
      return { value: formatPace(value), unit: t.units.perKm };
    case 'fastest_ride':
      // value is seconds per km: 1000 m in that time.
      return { value: formatSpeedKmh(1000, value), unit: t.units.kmh };
    case 'longest_gym':
    case 'longest_team':
    case 'longest_climb':
      return { value: formatDuration(value) };
  }
}

export function recordLabels(kinds: readonly RecordKind[]): string[] {
  return kinds.map((kind) => t.records.kinds[kind]);
}
