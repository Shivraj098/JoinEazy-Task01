import type { SubmissionStatus } from "./types";

export const formatDate = (value: string) =>
  new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(
    new Date(value),
  );

export const statusLabels: Record<SubmissionStatus, string> = {
  PENDING: "Pending",
  OVERDUE: "Overdue",
  SUBMITTED: "Submitted",
  SUBMITTED_LATE: "Submitted late",
};

export const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;
