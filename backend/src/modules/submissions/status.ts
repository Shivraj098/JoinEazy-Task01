export const SUBMISSION_STATUSES = ["PENDING", "OVERDUE", "SUBMITTED", "SUBMITTED_LATE"] as const;

export type SubmissionStatus = (typeof SUBMISSION_STATUSES)[number];

/** Status is derived on read, so it can never disagree with the stored facts. */
export function deriveStatus(
  acknowledgedAt: Date | null,
  dueAt: Date,
  now: Date = new Date(),
): SubmissionStatus {
  if (acknowledgedAt) {
    return acknowledgedAt.getTime() > dueAt.getTime() ? "SUBMITTED_LATE" : "SUBMITTED";
  }
  return now.getTime() > dueAt.getTime() ? "OVERDUE" : "PENDING";
}

export interface SubmissionSummary {
  total: number;
  submitted: number;
  pending: number;
  overdue: number;
  completionPercentage: number;
  statusBreakdown: Record<SubmissionStatus, number>;
}

/** "Submitted" includes late submissions. */
export function summarize(items: ReadonlyArray<{ status: SubmissionStatus }>): SubmissionSummary {
  const statusBreakdown: Record<SubmissionStatus, number> = {
    PENDING: 0,
    OVERDUE: 0,
    SUBMITTED: 0,
    SUBMITTED_LATE: 0,
  };
  for (const item of items) statusBreakdown[item.status] += 1;

  const total = items.length;
  const submitted = statusBreakdown.SUBMITTED + statusBreakdown.SUBMITTED_LATE;
  return {
    total,
    submitted,
    pending: statusBreakdown.PENDING,
    overdue: statusBreakdown.OVERDUE,
    completionPercentage: total === 0 ? 0 : Math.round((submitted / total) * 100),
    statusBreakdown,
  };
}
