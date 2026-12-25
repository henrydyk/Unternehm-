import { challengeValue, type ChallengeMetric, type ProofForScore } from './challenge.ts';
import { addDays, daysBetween } from './time.ts';

/**
 * Sponsored challenges: open to everyone, set up by Proof for a partner.
 * Proofs (verified activity with a post) count by the post's Berlin day
 * within the period, of the sport if one is set, whenever someone joined.
 * The server computes the same in private.sponsored_value().
 */

/** Finished challenges stay listed this many days, to fetch the reward. */
export const SPONSORED_LIST_DAYS = 14;

/** At most this long (the database checks the same). */
export const SPONSORED_MAX_DAYS = 92;

export type SponsoredPhase = 'upcoming' | 'running' | 'ended';

export interface SponsoredPeriod {
  startsOn: string;
  endsOn: string;
}

export function sponsoredPhase(period: SponsoredPeriod, today: string): SponsoredPhase {
  if (daysBetween(today, period.startsOn) > 0) return 'upcoming';
  if (daysBetween(period.endsOn, today) > 0) return 'ended';
  return 'running';
}

/** Still in the list: not ended more than SPONSORED_LIST_DAYS ago. */
export function sponsoredListed(period: SponsoredPeriod, today: string): boolean {
  return period.endsOn >= addDays(today, -SPONSORED_LIST_DAYS);
}

/** Days left including today; 0 once ended. */
export function sponsoredDaysLeft(period: SponsoredPeriod, today: string): number {
  return Math.max(0, daysBetween(today, period.endsOn) + 1);
}

export interface SponsoredProof extends ProofForScore {
  sport: string;
  /** Berlin calendar day of the post. */
  day: string;
}

export interface SponsoredRules extends SponsoredPeriod {
  metric: ChallengeMetric;
  sport: string | null;
}

/** Meters, seconds or proofs of one person in the period. */
export function sponsoredValue(challenge: SponsoredRules, proofs: SponsoredProof[]): number {
  return challengeValue(
    challenge.metric,
    proofs.filter(
      (p) =>
        p.day >= challenge.startsOn &&
        p.day <= challenge.endsOn &&
        (challenge.sport === null || p.sport === challenge.sport),
    ),
  );
}

/** 1 + the number of people with more. */
export function sponsoredRank(mine: number, everyone: number[]): number {
  return 1 + everyone.filter((v) => v > mine).length;
}

/** Share of the goal, 0..1. */
export function sponsoredProgress(value: number, goal: number): number {
  return goal > 0 ? Math.min(1, Math.max(0, value / goal)) : 0;
}
