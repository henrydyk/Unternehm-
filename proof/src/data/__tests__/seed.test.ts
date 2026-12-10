import { describe, expect, it } from 'vitest';

import { checkBirthdate } from '@/verification/age';
import { effectiveStreak } from '@/verification/streak';
import { berlinDate } from '@/verification/time';

import { createSeed, SEED_USER_IDS } from '../seed';
import { canSeeContentOf } from '../visibility';

const now = new Date('2026-12-10T12:00:00Z');
const db = createSeed(now);
const today = berlinDate(now);

describe('seed', () => {
  it('has 5 adult test users with unique usernames', () => {
    expect(db.profiles).toHaveLength(5);
    expect(new Set(db.profiles.map((p) => p.username)).size).toBe(5);
    for (const p of db.profiles) expect(checkBirthdate(p.birthdate, today).ok).toBe(true);
  });

  it('covers all four sports', () => {
    expect(new Set(db.activities.map((a) => a.sport))).toEqual(new Set(['run', 'ride', 'gym', 'team']));
  });

  it('gives every user 2–3 posts, each on its own verified activity', () => {
    for (const id of Object.values(SEED_USER_IDS)) {
      const count = db.posts.filter((p) => p.userId === id).length;
      expect(count).toBeGreaterThanOrEqual(2);
      expect(count).toBeLessThanOrEqual(3);
    }
    const activityIds = db.posts.map((p) => p.activityId);
    expect(new Set(activityIds).size).toBe(activityIds.length);
    for (const post of db.posts) {
      const activity = db.activities.find((a) => a.id === post.activityId);
      expect(activity?.status).toBe('verified');
      expect(activity?.userId).toBe(post.userId);
    }
  });

  it('only lets friends react and comment', () => {
    for (const r of db.reactions) {
      const post = db.posts.find((p) => p.id === r.postId)!;
      expect(canSeeContentOf(db, r.userId, post.userId)).toBe(true);
    }
    for (const c of db.comments) {
      const post = db.posts.find((p) => p.id === c.postId)!;
      expect(canSeeContentOf(db, c.userId, post.userId)).toBe(true);
    }
  });

  it('has live streaks and one broken streak (Sophie)', () => {
    const streak = (id: string) => {
      const p = db.profiles.find((x) => x.id === id)!;
      return effectiveStreak(p.streakCurrent, p.lastProofDate, today);
    };
    expect(streak(SEED_USER_IDS.lena)).toBe(12);
    expect(streak(SEED_USER_IDS.mia)).toBe(27);
    expect(streak(SEED_USER_IDS.sophie)).toBe(0);
  });

  it('contains no raw GPS data', () => {
    expect(db.tracksRaw).toHaveLength(0);
  });
});
