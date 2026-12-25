import { SOURCE_BY_SPORT, SPORTS, type FeedItem, type Sport } from '@/data/types';
import { berlinDate } from '@/verification/time';

import { monthOf } from './calendar';
import { formatDecimal } from './format';

export interface MonthRecap {
  month: string;
  proofs: number;
  /** Berlin days with at least one proof. */
  days: number;
  /** Run and ride. */
  distanceM: number;
  durationS: number;
  bySport: Record<Sport, number>;
  /** Proofs whose photos may go into the public image: not "Nur ich". Newest first. */
  photos: FeedItem[];
}

/**
 * One month of my proofs for the story image. "Nur ich" proofs count in the
 * numbers (like streak and challenge totals), their photos stay out.
 */
export function monthRecap(items: readonly FeedItem[], month: string): MonthRecap {
  const bySport = Object.fromEntries(SPORTS.map((s) => [s, 0])) as Record<Sport, number>;
  const days = new Set<string>();
  const photos: FeedItem[] = [];
  let proofs = 0;
  let distanceM = 0;
  let durationS = 0;
  for (const item of items) {
    const day = berlinDate(new Date(item.post.createdAt));
    if (monthOf(day) !== month) continue;
    proofs++;
    days.add(day);
    bySport[item.activity.sport]++;
    durationS += item.activity.durationS;
    if (SOURCE_BY_SPORT[item.activity.sport] === 'gps') distanceM += item.activity.distanceM ?? 0;
    if (item.post.visibility !== 'private') photos.push(item);
  }
  photos.sort((a, b) => b.post.createdAt.localeCompare(a.post.createdAt));
  return { month, proofs, days: days.size, distanceM, durationS, bySport, photos };
}

/** 64321 m -> "64,3" (km), 45000 s -> "12,5" (hours): one decimal, German comma. */
export function formatOneDecimal(value: number): string {
  return formatDecimal(Math.round(Math.max(0, value) * 10) / 10, 1);
}
