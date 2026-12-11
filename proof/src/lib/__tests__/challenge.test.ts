import { describe, expect, it } from 'vitest';

import type { ChallengeView } from '@/data/types';

import { challengeTimeLabel, formatChallengeValue, groupChallenges } from '../challenge';

describe('formatChallengeValue', () => {
  it('shows km with one decimal, rounded down', () => {
    expect(formatChallengeValue('distance', 23_820)).toEqual({ value: '23,8', unit: 'km' });
    expect(formatChallengeValue('distance', 999)).toEqual({ value: '0,9', unit: 'km' });
    expect(formatChallengeValue('distance', 0)).toEqual({ value: '0,0', unit: 'km' });
  });

  it('shows whole minutes and counts proofs', () => {
    expect(formatChallengeValue('minutes', 4_559)).toEqual({ value: '75', unit: 'Min.' });
    expect(formatChallengeValue('proofs', 1)).toEqual({ value: '1', unit: 'Proof' });
    expect(formatChallengeValue('proofs', 3)).toEqual({ value: '3', unit: 'Proofs' });
  });
});

describe('challengeTimeLabel', () => {
  const week = ['2026-12-07', '2026-12-13'] as const;
  it('counts down the days of a running week', () => {
    expect(challengeTimeLabel(...week, '2026-12-10')).toBe('Noch 4 Tage');
    expect(challengeTimeLabel(...week, '2026-12-13')).toBe('Letzter Tag');
  });
  it('says when it starts and when it is over', () => {
    expect(challengeTimeLabel(...week, '2026-12-06')).toBe('Startet morgen');
    expect(challengeTimeLabel(...week, '2026-12-03')).toBe('Startet in 4 Tagen');
    expect(challengeTimeLabel(...week, '2026-12-14')).toBe('Beendet');
  });
});

describe('groupChallenges', () => {
  const view = (name: string, weekStart: string, membership: ChallengeView['membership']): ChallengeView => ({
    challenge: {
      id: name,
      name,
      metric: 'proofs',
      weekStart,
      weekEnd: weekStart.replace(/\d\d$/, (d) => String(Number(d) + 6).padStart(2, '0')),
      createdBy: null,
      createdAt: '2026-12-01T00:00:00Z',
    },
    creatorUsername: null,
    isCreator: false,
    membership,
    leaderboard: [],
    invitedCount: 0,
  });

  it('puts invitations first and drops invitations that are over', () => {
    const groups = groupChallenges(
      [
        view('next', '2026-12-14', 'joined'),
        view('invite', '2026-12-07', 'invited'),
        view('now', '2026-12-07', 'joined'),
        view('old', '2026-11-30', 'joined'),
        view('old invite', '2026-11-30', 'invited'),
      ],
      '2026-12-10',
    );
    const names = (list: ChallengeView[]) => list.map((v) => v.challenge.name);
    expect(names(groups.invites)).toEqual(['invite']);
    expect(names(groups.active)).toEqual(['next', 'now']);
    expect(names(groups.finished)).toEqual(['old']);
  });
});
