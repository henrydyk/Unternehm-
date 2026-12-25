import { describe, expect, it } from 'vitest';

import { groupReports, type OpenReport } from '../moderation.ts';

const r = (targetType: OpenReport['targetType'], targetId: string, reason: string, createdAt: string): OpenReport => ({
  targetType,
  targetId,
  reason,
  createdAt,
});

describe('groupReports', () => {
  it('groups per target, counts reasons, most reported first', () => {
    const groups = groupReports([
      r('post', 'p1', 'fake_activity', '2026-12-20T10:00:00Z'),
      r('comment', 'c1', 'spam', '2026-12-21T10:00:00Z'),
      r('comment', 'c1', 'harassment', '2026-12-22T10:00:00Z'),
      r('comment', 'c1', 'spam', '2026-12-19T10:00:00Z'),
    ]);
    expect(groups).toEqual([
      {
        targetType: 'comment',
        targetId: 'c1',
        count: 3,
        reasons: [
          { reason: 'spam', count: 2 },
          { reason: 'harassment', count: 1 },
        ],
        firstReportedAt: '2026-12-19T10:00:00Z',
        lastReportedAt: '2026-12-22T10:00:00Z',
      },
      {
        targetType: 'post',
        targetId: 'p1',
        count: 1,
        reasons: [{ reason: 'fake_activity', count: 1 }],
        firstReportedAt: '2026-12-20T10:00:00Z',
        lastReportedAt: '2026-12-20T10:00:00Z',
      },
    ]);
  });

  it('with the same count the one waiting longest comes first; the same id of another type is another target', () => {
    const groups = groupReports([
      r('post', 'x', 'spam', '2026-12-22T10:00:00Z'),
      r('profile', 'x', 'spam', '2026-12-20T10:00:00Z'),
    ]);
    expect(groups.map((g) => g.targetType)).toEqual(['profile', 'post']);
  });

  it('stops at the limit', () => {
    const many = Array.from({ length: 5 }, (_, i) => r('post', `p${i}`, 'spam', `2026-12-2${i}T10:00:00Z`));
    expect(groupReports(many, 3).map((g) => g.targetId)).toEqual(['p0', 'p1', 'p2']);
    expect(groupReports([])).toEqual([]);
  });
});
