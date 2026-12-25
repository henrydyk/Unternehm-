import { groupReports, type OpenReport, type ReportGroup } from '@/verification/moderation';

import { REPORT_REASONS, type ModerationItem, type Report, type ReportReason } from './types';

export type { ReportGroup };

/** Reports nobody has acted on yet. */
export function isOpenReport(report: Report): boolean {
  return !report.resolvedAt;
}

/** Open reports grouped per target (same order as the Edge Function). */
export function moderationGroups(reports: readonly Report[]): ReportGroup[] {
  const open: OpenReport[] = reports
    .filter(isOpenReport)
    .map((r) => ({ targetType: r.targetType, targetId: r.targetId, reason: r.reason, createdAt: r.createdAt }));
  return groupReports(open);
}

/** Reason codes the app knows; anything else counts as 'other'. */
export function knownReasons(reasons: readonly { reason: string; count: number }[]): ModerationItem['reasons'] {
  const counts = new Map<ReportReason, number>();
  for (const { reason, count } of reasons) {
    const code = (REPORT_REASONS as readonly string[]).includes(reason) ? (reason as ReportReason) : 'other';
    counts.set(code, (counts.get(code) ?? 0) + count);
  }
  return [...counts.entries()]
    .map(([reason, count]) => ({ reason, count }))
    .sort((a, b) => b.count - a.count || REPORT_REASONS.indexOf(a.reason) - REPORT_REASONS.indexOf(b.reason));
}
