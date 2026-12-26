import { describe, expect, it } from 'vitest';

import type { SponsoredView } from '@/data/types';
import { pickSponsoredHighlight } from '@/lib/sponsored';

const TODAY = '2026-12-23';

function view(
  id: string,
  over: Partial<SponsoredView> & { startsOn?: string; endsOn?: string; goal?: number },
): SponsoredView {
  const { startsOn = '2026-12-21', endsOn = '2026-12-27', goal = 5, ...rest } = over;
  return {
    challenge: {
      id,
      name: id,
      sponsorName: 'Beispiel',
      sponsorColor: '#3DD6E0',
      description: null,
      metric: 'days',
      sport: null,
      goal,
      startsOn,
      endsOn,
      reward: '20 %',
      rewardTerms: null,
      createdAt: '2026-12-01T00:00:00Z',
    },
    participants: 2,
    joined: false,
    myValue: null,
    myRank: null,
    claimed: false,
    friends: [],
    ...rest,
  };
}

describe('pickSponsoredHighlight', () => {
  it('shows nothing without a running challenge', () => {
    expect(pickSponsoredHighlight([], TODAY)).toBeNull();
    const upcoming = view('upcoming', { startsOn: '2026-12-28', endsOn: '2027-01-03' });
    const over = view('over', { startsOn: '2026-12-14', endsOn: '2026-12-20' });
    expect(pickSponsoredHighlight([upcoming, over], TODAY)).toBeNull();
  });

  it('prefers one I joined over one I could join', () => {
    const open = view('open', { endsOn: '2026-12-24' });
    const mine = view('mine', { joined: true, myValue: 2 });
    expect(pickSponsoredHighlight([open, mine], TODAY)?.challenge.id).toBe('mine');
  });

  it('a reached goal with the code still waiting comes first, even after the end', () => {
    const mine = view('mine', { joined: true, myValue: 2 });
    const reached = view('reached', { joined: true, myValue: 5, startsOn: '2026-12-14', endsOn: '2026-12-20' });
    expect(pickSponsoredHighlight([mine, reached], TODAY)?.challenge.id).toBe('reached');
    const claimed = { ...reached, claimed: true };
    expect(pickSponsoredHighlight([mine, claimed], TODAY)?.challenge.id).toBe('mine');
  });

  it('among equals, the one ending soonest', () => {
    const later = view('later', { endsOn: '2027-01-15' });
    const sooner = view('sooner', { endsOn: '2026-12-27' });
    expect(pickSponsoredHighlight([later, sooner], TODAY)?.challenge.id).toBe('sooner');
  });
});
