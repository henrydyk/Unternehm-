import type { ChallengeMetric, ChallengeView } from '@/data/types';
import { t } from '@/i18n';
import { formatDecimal } from '@/lib/format';
import { challengeDaysLeft, challengePhase, type ChallengePhase } from '@/verification/challenge';
import { daysBetween } from '@/verification/time';

/** Leaderboard value with its unit: 23820 m -> "23,8" km, 4500 s -> "75" Min., 3 -> "3" Proofs, 3 -> "3" aktive Tage. */
export function formatChallengeValue(metric: ChallengeMetric, value: number): { value: string; unit: string } {
  switch (metric) {
    case 'distance':
      return { value: formatDecimal(Math.floor(value / 100) / 10, 1), unit: t.challenges.unit.distance() };
    case 'minutes':
      return { value: String(Math.floor(value / 60)), unit: t.challenges.unit.minutes() };
    case 'proofs':
      return { value: String(value), unit: t.challenges.unit.proofs(value) };
    case 'days':
      return { value: String(value), unit: t.challenges.unit.days(value) };
  }
}

/** Where the challenge stands today: "Noch 4 Tage", "Startet morgen", "Beendet". */
export function challengeTimeLabel(weekStart: string, weekEnd: string, today: string): string {
  const phase = challengePhase(weekStart, weekEnd, today);
  if (phase === 'upcoming') return t.challenges.startsIn(daysBetween(today, weekStart));
  if (phase === 'running') return t.challenges.daysLeft(challengeDaysLeft(weekEnd, today));
  return t.challenges.finished;
}

export interface ChallengeGroups {
  invites: ChallengeView[];
  active: ChallengeView[];
  finished: ChallengeView[];
}

/** Invitations first, then running/upcoming, then finished. Old invitations are dropped. */
export function groupChallenges(views: ChallengeView[], today: string): ChallengeGroups {
  const groups: ChallengeGroups = { invites: [], active: [], finished: [] };
  for (const view of views) {
    const phase: ChallengePhase = challengePhase(view.challenge.weekStart, view.challenge.weekEnd, today);
    if (view.membership === 'invited') {
      if (phase !== 'finished') groups.invites.push(view);
    } else if (phase === 'finished') {
      groups.finished.push(view);
    } else {
      groups.active.push(view);
    }
  }
  return groups;
}
