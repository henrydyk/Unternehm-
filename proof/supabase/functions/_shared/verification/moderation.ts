/**
 * Moderation queue: open reports grouped by what they are about. Shared by
 * the LocalDataStore and the Edge Function moderation (Deno), so both order
 * the queue the same way. Reporter ids never leave this function.
 */

export type ReportTarget = 'post' | 'comment' | 'profile';

export interface OpenReport {
  targetType: ReportTarget;
  targetId: string;
  reason: string;
  /** ISO timestamp */
  createdAt: string;
}

export interface ReportGroup {
  targetType: ReportTarget;
  targetId: string;
  count: number;
  /** Most frequent first; ties alphabetically. */
  reasons: { reason: string; count: number }[];
  firstReportedAt: string;
  lastReportedAt: string;
}

/** The queue shows at most this many targets at once. */
export const MODERATION_QUEUE_LIMIT = 100;

/**
 * Groups reports per target. Most reported first, then the one waiting
 * longest, so nothing old drowns under new single reports for long.
 */
export function groupReports(reports: readonly OpenReport[], limit = MODERATION_QUEUE_LIMIT): ReportGroup[] {
  const groups = new Map<string, { group: ReportGroup; reasons: Map<string, number> }>();
  for (const r of reports) {
    const key = `${r.targetType}:${r.targetId}`;
    let entry = groups.get(key);
    if (!entry) {
      entry = {
        group: {
          targetType: r.targetType,
          targetId: r.targetId,
          count: 0,
          reasons: [],
          firstReportedAt: r.createdAt,
          lastReportedAt: r.createdAt,
        },
        reasons: new Map(),
      };
      groups.set(key, entry);
    }
    const { group, reasons } = entry;
    group.count += 1;
    if (r.createdAt < group.firstReportedAt) group.firstReportedAt = r.createdAt;
    if (r.createdAt > group.lastReportedAt) group.lastReportedAt = r.createdAt;
    reasons.set(r.reason, (reasons.get(r.reason) ?? 0) + 1);
  }
  return [...groups.values()]
    .map(({ group, reasons }) => ({
      ...group,
      reasons: [...reasons.entries()]
        .map(([reason, count]) => ({ reason, count }))
        .sort((a, b) => b.count - a.count || a.reason.localeCompare(b.reason)),
    }))
    .sort(
      (a, b) =>
        b.count - a.count || a.firstReportedAt.localeCompare(b.firstReportedAt) || a.targetId.localeCompare(b.targetId),
    )
    .slice(0, limit);
}
