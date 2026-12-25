import { useState } from "react";
import { Link } from "react-router";
import { Button } from "../../components/Button";
import { buttonClass } from "../../components/buttonClass";
import { Alert, Dialog, Panel, ProgressBar, StatusBadge, TypeTag } from "../../components/ui";
import { api } from "../../lib/api";
import { formatDate } from "../../lib/format";
import type { Assignment, StudentState } from "../../lib/types";
import { errorMessage } from "../../lib/useResource";

/** A student's view of one assignment, including the two-step acknowledgment. */
export default function StudentAssignmentDetail({
  assignment,
  state,
  userId,
  onChange,
}: {
  assignment: Assignment;
  state: StudentState;
  userId: string;
  onChange: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const isGroup = assignment.submissionType === "GROUP";
  const done = state.acknowledgedAt !== null;

  async function acknowledge() {
    setBusy(true);
    setProblem(null);
    try {
      await api.post(`/assignments/${assignment.id}/acknowledge`);
      onChange();
    } catch (error) {
      setProblem(errorMessage(error));
    }
    setBusy(false);
    setConfirming(false);
  }

  return (
    <article className="space-y-6">
      <Link
        to={`/courses/${assignment.courseId}`}
        className="font-semibold text-brand hover:underline"
      >
        ← Course assignments
      </Link>

      <header>
        <div className="flex flex-wrap gap-2">
          <TypeTag type={assignment.submissionType} />
          <StatusBadge status={state.status} />
        </div>
        <h1 className="mt-2 font-serif text-3xl font-bold break-words">{assignment.title}</h1>
        <p className="mt-1 text-muted">Due {formatDate(assignment.dueAt)}</p>
      </header>

      <div className="grid items-start gap-4 lg:grid-cols-[3fr_2fr]">
        <Panel>
          <h2 className="font-serif text-xl font-semibold">Instructions</h2>
          <p className="mt-3 leading-7 break-words whitespace-pre-wrap">{assignment.description}</p>
          <a
            href={assignment.oneDriveUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={`${buttonClass("secondary")} mt-5`}
          >
            Open OneDrive upload link<span className="sr-only"> (opens in a new tab)</span>
          </a>
        </Panel>

        <Panel className={done ? "border-done" : ""}>
          <h2 className="font-serif text-xl font-semibold">
            {isGroup ? "Group submission" : "Your submission"}
          </h2>

          {done ? (
            <div role="status" className="mt-4 flex items-center gap-4">
              <span
                aria-hidden="true"
                className="flex h-16 w-16 shrink-0 animate-stamp items-center justify-center rounded-full border-4 border-double border-done text-3xl font-bold text-done"
              >
                ✓
              </span>
              <p>
                <strong>Acknowledged</strong>
                <br />
                {isGroup && state.acknowledgedBy && `by ${state.acknowledgedBy.name}, `}
                {state.acknowledgedAt && formatDate(state.acknowledgedAt)}
              </p>
            </div>
          ) : (
            <p className="mt-3">
              Upload your work to OneDrive first, then acknowledge it here.
              {isGroup && " The group leader does this once for everyone."}
            </p>
          )}

          <div className="mt-4">
            <ProgressBar value={done ? 100 : 0} label="Submission progress" />
          </div>

          <div className="mt-4 space-y-3">
            {problem && <Alert>{problem}</Alert>}
            {state.canAcknowledge && (
              <Button className="w-full" onClick={() => setConfirming(true)}>
                Yes, I have submitted
              </Button>
            )}
            {!done && state.blockedReason === "NO_GROUP" && (
              <Alert tone="info">
                You need a group first.{" "}
                <Link
                  to={`/courses/${assignment.courseId}?tab=group`}
                  className="font-semibold underline"
                >
                  Go to My group
                </Link>
              </Alert>
            )}
            {!done && state.blockedReason === "NOT_LEADER" && (
              <Alert tone="info">Waiting for your group leader to acknowledge.</Alert>
            )}
          </div>

          {state.group && (
            <>
              <h3 className="mt-5 font-semibold">{state.group.name}</h3>
              <ul className="mt-1 divide-y divide-line">
                {state.group.members.map((member) => (
                  <li key={member.id} className="flex justify-between gap-2 py-2">
                    <span className="min-w-0 truncate">
                      {member.name}
                      {member.id === userId && " (you)"}
                      {member.id === state.group?.leaderId && ", leader"}
                    </span>
                    <span className={done ? "font-semibold text-done" : "text-muted"}>
                      {done ? "✓ Covered" : "Waiting"}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Panel>
      </div>

      {confirming && (
        <Dialog title="Confirm your submission" onClose={() => !busy && setConfirming(false)}>
          <p>
            {isGroup
              ? "You are confirming for your whole group that the work is uploaded to OneDrive."
              : "You are confirming that your work is uploaded to OneDrive."}{" "}
            This cannot be undone.
          </p>
          <div className="mt-5 flex justify-end gap-2">
            <Button variant="secondary" disabled={busy} onClick={() => setConfirming(false)}>
              Cancel
            </Button>
            <Button busy={busy} onClick={() => void acknowledge()}>
              Confirm submission
            </Button>
          </div>
        </Dialog>
      )}
    </article>
  );
}
