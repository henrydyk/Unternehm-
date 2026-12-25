import { describe, expect, it } from 'vitest';

import { earnedMilestones, newMilestones, nextMilestone } from '../badges';

describe('streak badges', () => {
  it('earned and next follow the best streak', () => {
    expect(earnedMilestones(0)).toEqual([]);
    expect(earnedMilestones(30)).toEqual([3, 7, 14, 30]);
    expect(nextMilestone(30)).toBe(50);
    expect(nextMilestone(2)).toBe(3);
    expect(nextMilestone(400)).toBeNull();
  });

  it('a post earns the badges it crosses', () => {
    expect(newMilestones(6, 7)).toEqual([7]);
    expect(newMilestones(7, 7)).toEqual([]);
    expect(newMilestones(0, 1)).toEqual([]);
  });
});
