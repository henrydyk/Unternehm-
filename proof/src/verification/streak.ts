import { daysBetween } from './time.ts';

/**
 * Hard streak: one Europe/Berlin calendar day without a verified proof post
 * resets the streak to 0. No rest days, no freeze.
 *
 * The stored counter is only updated when someone posts, so readers must use
 * the effective value: still alive if the last proof was today or yesterday
 * (today is not over yet), otherwise 0.
 */
export function effectiveStreak(
  streakCurrent: number,
  lastProofDate: string | null,
  today: string,
): number {
  if (!lastProofDate || streakCurrent <= 0) return 0;
  const gap = daysBetween(lastProofDate, today);
  return gap === 0 || gap === 1 ? streakCurrent : 0;
}

/**
 * - none: no living streak
 * - safe: there is a proof today
 * - atRisk: the last proof was yesterday; without a proof today the streak ends at midnight
 */
export type StreakStatus = 'none' | 'safe' | 'atRisk';

export function streakStatus(streakCurrent: number, lastProofDate: string | null, today: string): StreakStatus {
  if (effectiveStreak(streakCurrent, lastProofDate, today) === 0 || !lastProofDate) return 'none';
  return daysBetween(lastProofDate, today) === 0 ? 'safe' : 'atRisk';
}

export interface StreakState {
  streakCurrent: number;
  streakBest: number;
  /** YYYY-MM-DD (Europe/Berlin) */
  lastProofDate: string | null;
}

/**
 * New streak after a proof post on `today` (Europe/Berlin): same day keeps
 * it, the day after adds 1, anything else starts again at 1.
 * Mirrors the trigger public.on_post_created() in supabase/migrations.
 */
export function streakAfterProof(state: StreakState, today: string): StreakState {
  const gap = state.lastProofDate ? daysBetween(state.lastProofDate, today) : null;
  const current = gap === 0 ? state.streakCurrent : gap === 1 ? state.streakCurrent + 1 : 1;
  return {
    streakCurrent: current,
    streakBest: Math.max(state.streakBest, current),
    lastProofDate: today,
  };
}
