/** Streak badges: earned once the best streak reaches the number of days. */
export const STREAK_MILESTONES = [3, 7, 14, 30, 50, 100, 200, 365] as const;

export function earnedMilestones(streakBest: number): number[] {
  return STREAK_MILESTONES.filter((m) => streakBest >= m);
}

/** The next badge to earn, or null when all are earned. */
export function nextMilestone(streakBest: number): number | null {
  return STREAK_MILESTONES.find((m) => streakBest < m) ?? null;
}

/** Badges a post just earned: the best streak went from `before` to `after`. */
export function newMilestones(before: number, after: number): number[] {
  return STREAK_MILESTONES.filter((m) => before < m && after >= m);
}
