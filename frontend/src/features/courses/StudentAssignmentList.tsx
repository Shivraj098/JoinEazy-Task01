import { useState } from "react";
import { Link } from "react-router";
import { EmptyState, ProgressBar, StatusBadge, TypeTag } from "../../components/ui";
import { formatDate, statusLabels } from "../../lib/format";
import type { Assignment, StudentState, SubmissionStatus } from "../../lib/types";
import { controlClass } from "../../components/controlClass";

export type StudentAssignment = Assignment & { state: StudentState };

export function StudentAssignmentList({ assignments }: { assignments: StudentAssignment[] }) {
  const [filter, setFilter] = useState<SubmissionStatus | "ALL">("ALL");
  if (assignments.length === 0) {
    return <EmptyState title="No assignments yet">New work will show up here.</EmptyState>;
  }

  const done = assignments.filter((item) => item.state.acknowledgedAt).length;
  const percentage = Math.round((done / assignments.length) * 100);
  const shown = assignments.filter((item) => filter === "ALL" || item.state.status === filter);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-60 flex-1">
          <p className="mb-2">
            <strong>{done}</strong> of {assignments.length} submitted
          </p>
          <ProgressBar value={percentage} label="Your progress in this course" />
        </div>
        <label className="text-sm font-semibold">
          Show
          <select
            value={filter}
            onChange={(event) => setFilter(event.target.value as SubmissionStatus | "ALL")}
            className={`${controlClass()} mt-1`}
          >
            <option value="ALL">All assignments</option>
            {Object.entries(statusLabels).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {shown.length === 0 && <EmptyState title="Nothing with that status" />}
      <ul className="space-y-3">
        {shown.map((assignment) => (
          <li key={assignment.id}>
            <Link
              to={`/assignments/${assignment.id}`}
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-white p-4 hover:border-brand"
            >
              <div className="min-w-0">
                <h2 className="font-serif text-lg font-semibold break-words">{assignment.title}</h2>
                <p className="text-sm text-muted">Due {formatDate(assignment.dueAt)}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <TypeTag type={assignment.submissionType} />
                <StatusBadge status={assignment.state.status} />
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
