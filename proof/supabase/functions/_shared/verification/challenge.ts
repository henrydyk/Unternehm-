import { daysBetween } from './time.ts';

/**
 * Weekly challenges (Monday–Sunday, Europe/Berlin). Only proofs count: a
 * verified activity with a post, dated by the post's Berlin calendar day.
 * The server computes the same in public.challenge_leaderboard().
 */

/** `days`: days with at least one proof (a bit every day counts, however long). */
export const CHALLENGE_METRICS = ['distance', 'minutes', 'proofs', 'days'] as const;
export type ChallengeMetric = (typeof CHALLENGE_METRICS)[number];

export const CHALLENGE_NAME_MAX = 40;

export type ChallengePhase = 'upcoming' | 'running' | 'finished';

export function challengePhase(weekStart: string, weekEnd: string, today: string): ChallengePhase {
  if (daysBetween(today, weekStart) > 0) return 'upcoming';
  if (daysBetween(weekEnd, today) > 0) return 'finished';
  return 'running';
}

/** Days left including today (7 on Monday, 1 on Sunday), 0 once finished. */
export function challengeDaysLeft(weekEnd: string, today: string): number {
  return Math.max(0, daysBetween(today, weekEnd) + 1);
}

export interface ProofForScore {
  distanceM: number | null;
  durationS: number;
  /** Berlin calendar day of the post. */
  day: string;
}

/** Raw value of one member: meters, seconds, the number of proofs or of days with a proof. */
export function challengeValue(metric: ChallengeMetric, proofs: ProofForScore[]): number {
  switch (metric) {
    case 'distance':
      return proofs.reduce((sum, p) => sum + (p.distanceM ?? 0), 0);
    case 'minutes':
      return proofs.reduce((sum, p) => sum + p.durationS, 0);
    case 'proofs':
      return proofs.length;
    case 'days':
      return new Set(proofs.map((p) => p.day)).size;
  }
}

export interface ScoreRow {
  userId: string;
  username: string;
  value: number;
}

/** Highest value first; equal values share a rank (1, 1, 3), then by name. */
export function rankLeaderboard<T extends ScoreRow>(rows: T[]): (T & { rank: number })[] {
  const sorted = [...rows].sort((a, b) => b.value - a.value || a.username.localeCompare(b.username));
  let rank = 0;
  return sorted.map((row, i) => {
    if (i === 0 || row.value !== sorted[i - 1]?.value) rank = i + 1;
    return { ...row, rank };
  });
}
