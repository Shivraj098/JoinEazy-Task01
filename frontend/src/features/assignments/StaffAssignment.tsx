import { useState } from "react";
import { Link } from "react-router";
import { buttonClass } from "../../components/buttonClass";
import { controlClass } from "../../components/controlClass";
import { Alert, EmptyState, Loading, Panel, StatusBadge, TypeTag } from "../../components/ui";
import { formatDate, plural, statusLabels } from "../../lib/format";
import type { Assignment, Person, SubmissionStatus, Summary } from "../../lib/types";
import { useResource } from "../../lib/useResource";

interface Recipient {
  id: string;
  name: string;
  status: SubmissionStatus;
  acknowledgedAt: string | null;
  acknowledgedBy: { id: string; name: string } | null;
  members: Person[];
}

interface Monitoring {
  summary: Summary;
  recipients: Recipient[];
  studentsWithoutGroup: Person[];
}

const segmentColors: Record<SubmissionStatus, string> = {
  SUBMITTED: "bg-done",
  SUBMITTED_LATE: "bg-late",
  PENDING: "bg-line",
  OVERDUE: "bg-over",
};

export function StaffAssignment({ assignment }: { assignment: Assignment }) {
  const [filter, setFilter] = useState<SubmissionStatus | "ALL">("ALL");
  const { data, error } = useResource<Monitoring>(`/assignments/${assignment.id}/submissions`);
  const isGroup = assignment.submissionType === "GROUP";

  return (
    <div className="space-y-6">
      <Link
        to={`/courses/${assignment.courseId}`}
        className="font-semibold text-brand hover:underline"
      >
        ← Course assignments
      </Link>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-serif text-3xl font-bold break-words">{assignment.title}</h1>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-muted">
            <TypeTag type={assignment.submissionType} />
            Due {formatDate(assignment.dueAt)}
          </p>
        </div>
        <Link to={`/assignments/${assignment.id}/edit`} className={buttonClass("secondary")}>
          Edit assignment
        </Link>
      </header>

      <Panel>
        <p className="leading-7 break-words whitespace-pre-wrap">{assignment.description}</p>
        <a
          href={assignment.oneDriveUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 inline-block font-semibold text-brand underline"
        >
          OneDrive upload link<span className="sr-only"> (opens in a new tab)</span>
        </a>
      </Panel>

      {error && <Alert>{error}</Alert>}
      {!data && !error && <Loading label="Loading submissions" />}
      {data && <Results data={data} isGroup={isGroup} filter={filter} onFilter={setFilter} />}
    </div>
  );
}

function Results({
  data,
  isGroup,
  filter,
  onFilter,
}: {
  data: Monitoring;
  isGroup: boolean;
  filter: SubmissionStatus | "ALL";
  onFilter: (value: SubmissionStatus | "ALL") => void;
}) {
  const { summary, recipients, studentsWithoutGroup } = data;
  const noun = isGroup ? "group" : "student";
  const shown = recipients.filter((item) => filter === "ALL" || item.status === filter);

  return (
    <>
      <Panel>
        <h2 className="font-serif text-xl font-semibold">
          {summary.submitted} of {plural(summary.total, noun)} submitted (
          {summary.completionPercentage}%)
        </h2>
        {/* One segment per recipient, so the shape of the class is visible at a glance. */}
        <div aria-hidden="true" className="mt-3 flex h-4 gap-0.5 overflow-hidden rounded">
          {[...recipients]
            .sort((a, b) => a.status.localeCompare(b.status))
            .reverse()
            .map((item) => (
              <span
                key={item.id}
                title={`${item.name}: ${statusLabels[item.status]}`}
                className={`flex-1 ${segmentColors[item.status]}`}
              />
            ))}
        </div>
        <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
          {Object.entries(statusLabels).map(([status, label]) => (
            <li key={status} className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className={`h-3 w-3 rounded-sm ${segmentColors[status as SubmissionStatus]}`}
              />
              {label}: {summary.statusBreakdown[status as SubmissionStatus]}
            </li>
          ))}
        </ul>
      </Panel>

      {studentsWithoutGroup.length > 0 && (
        <Alert tone="info">
          {plural(studentsWithoutGroup.length, "student")} without a group cannot submit yet:{" "}
          {studentsWithoutGroup.map((student) => student.name).join(", ")}
        </Alert>
      )}

      <label className="block max-w-60 text-sm font-semibold">
        Filter by status
        <select
          value={filter}
          onChange={(event) => onFilter(event.target.value as SubmissionStatus | "ALL")}
          className={`${controlClass()} mt-1`}
        >
          <option value="ALL">All</option>
          {Object.entries(statusLabels).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>

      {shown.length === 0 ? (
        <EmptyState
          title={recipients.length === 0 ? `No ${noun}s to track yet` : "Nothing with that status"}
        />
      ) : (
        <ul className="divide-y divide-line rounded-lg border border-line bg-white">
          {shown.map((item) => (
            <li key={item.id} className="flex flex-wrap items-start justify-between gap-3 p-4">
              <div className="min-w-0">
                <p className="font-semibold">{item.name}</p>
                <p className="text-sm break-words text-muted">
                  {isGroup
                    ? item.members.map((member) => member.name).join(", ")
                    : (item.members[0]?.studentId ?? item.members[0]?.email)}
                </p>
              </div>
              <div className="text-right">
                <StatusBadge status={item.status} />
                {item.acknowledgedAt && (
                  <p className="mt-1 text-sm text-muted">
                    {isGroup && item.acknowledgedBy && `${item.acknowledgedBy.name}, `}
                    {formatDate(item.acknowledgedAt)}
                  </p>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
