import { daysBetween } from './time';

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
