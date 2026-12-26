import type { SponsoredChallenge, SponsoredView } from '@/data/types';
import { t } from '@/i18n';
import { challengeTimeLabel, formatChallengeValue } from '@/lib/challenge';
import { sponsoredPhase } from '@/verification/sponsored';
import { daysBetween } from '@/verification/time';

/**
 * "25 km · Laufen", "5 Proofs", "4 Proofs · Bouldern", "An 5 von 7 Tagen aktiv".
 * Whole kilometers without ",0". `short` for narrow boxes: "5 von 7 Tagen".
 */
export function sponsoredGoalLabel(
  challenge: Pick<SponsoredChallenge, 'metric' | 'goal' | 'sport' | 'startsOn' | 'endsOn'>,
  short = false,
): string {
  if (challenge.metric === 'days') {
    const period = daysBetween(challenge.startsOn, challenge.endsOn) + 1;
    const label = (short ? t.sponsored.daysGoalShort : t.sponsored.daysGoal)(challenge.goal, period);
    return challenge.sport ? `${label} · ${t.sports[challenge.sport]}` : label;
  }
  const { value, unit } = formatChallengeValue(challenge.metric, challenge.goal);
  const shown = challenge.metric === 'distance' && challenge.goal % 1000 === 0 ? String(challenge.goal / 1000) : value;
  return challenge.sport ? `${shown} ${unit} · ${t.sports[challenge.sport]}` : `${shown} ${unit}`;
}

/** "Noch 4 Tage", "Startet morgen", "Beendet". */
export function sponsoredTimeLabel(challenge: Pick<SponsoredChallenge, 'startsOn' | 'endsOn'>, today: string): string {
  return challengeTimeLabel(challenge.startsOn, challenge.endsOn, today);
}

/** What is still missing, rounded up for kilometers ("Noch 1,2 km"); null once reached. */
export function sponsoredRemaining(
  challenge: Pick<SponsoredChallenge, 'metric' | 'goal'>,
  value: number,
): string | null {
  const left = challenge.goal - value;
  if (left <= 0) return null;
  const up =
    challenge.metric === 'distance'
      ? Math.ceil(left / 100) * 100
      : challenge.metric === 'minutes'
        ? Math.ceil(left / 60) * 60
        : left;
  const f = formatChallengeValue(challenge.metric, up);
  return t.sponsored.remaining(f.value, f.unit);
}

/** The goal without the sport, for "3 / 5 aktive Tage" or "23,8 / 25 km". */
export function sponsoredGoalShort(
  challenge: Pick<SponsoredChallenge, 'metric' | 'goal' | 'startsOn' | 'endsOn'>,
): string {
  if (challenge.metric === 'days') return `${challenge.goal} ${t.challenges.unit.days(challenge.goal)}`;
  return sponsoredGoalLabel({ ...challenge, sport: null });
}

/**
 * The one sponsored challenge worth showing in the feed and on the start
 * screen: a reached goal whose code I have not fetched yet, else one I joined
 * that is still running, else a running one I could join. Ending soonest first.
 */
export function pickSponsoredHighlight(views: SponsoredView[], today: string): SponsoredView | null {
  const priority = (view: SponsoredView): number | null => {
    const reached = view.joined && (view.myValue ?? 0) >= view.challenge.goal;
    if (reached) return view.claimed ? null : 0;
    if (sponsoredPhase(view.challenge, today) !== 'running') return null;
    return view.joined ? 1 : 2;
  };
  const candidates = views
    .map((view) => ({ view, priority: priority(view) }))
    .filter((c): c is { view: SponsoredView; priority: number } => c.priority !== null)
    .sort((a, b) => a.priority - b.priority || a.view.challenge.endsOn.localeCompare(b.view.challenge.endsOn));
  return candidates[0]?.view ?? null;
}

/** Black or white text on the sponsor colour, whichever reads better. */
export function textOn(hex: string): '#000000' | '#FFFFFF' {
  const n = Number.parseInt(hex.slice(1), 16);
  if (!/^#[0-9a-f]{6}$/i.test(hex) || Number.isNaN(n)) return '#000000';
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return luminance > 0.179 ? '#000000' : '#FFFFFF';
}
