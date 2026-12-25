import { useState, type SyntheticEvent } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { Button } from "../../components/Button";
import { controlClass } from "../../components/controlClass";
import { FormField } from "../../components/FormField";
import { Alert, Loading, Panel } from "../../components/ui";
import { api, getFieldErrors } from "../../lib/api";
import type { Assignment, AssignmentTarget, Group, SubmissionType } from "../../lib/types";
import { errorMessage, useResource } from "../../lib/useResource";

export default function AssignmentFormPage() {
  const { courseId, assignmentId } = useParams();
  const existing = useResource<{ assignment: Assignment; locked: boolean }>(
    assignmentId ? `/assignments/${assignmentId}` : null,
  );
  const targetCourse = courseId ?? existing.data?.assignment.courseId;
  const groups = useResource<{ groups: Group[] }>(
    targetCourse ? `/courses/${targetCourse}/groups` : null,
  );

  const error = existing.error ?? groups.error;
  if (error) return <Alert>{error}</Alert>;
  if (!targetCourse || !groups.data) return <Loading label="Loading form" />;

  return (
    <Form
      courseId={targetCourse}
      assignment={existing.data?.assignment}
      locked={existing.data?.locked ?? false}
      groups={groups.data.groups}
    />
  );
}

/** datetime-local works in the viewer's time zone; the API stores UTC. */
function toLocalInput(iso: string): string {
  const date = new Date(iso);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

function Form({
  courseId,
  assignment,
  locked,
  groups,
}: {
  courseId: string;
  assignment: Assignment | undefined;
  locked: boolean;
  groups: Group[];
}) {
  const navigate = useNavigate();
  const [title, setTitle] = useState(assignment?.title ?? "");
  const [description, setDescription] = useState(assignment?.description ?? "");
  const [due, setDue] = useState(assignment ? toLocalInput(assignment.dueAt) : "");
  const [oneDriveUrl, setUrl] = useState(assignment?.oneDriveUrl ?? "");
  const [submissionType, setType] = useState<SubmissionType>(
    assignment?.submissionType ?? "INDIVIDUAL",
  );
  const [targetType, setTarget] = useState<AssignmentTarget>(
    assignment?.targetType ?? "ALL_STUDENTS",
  );
  const [groupIds, setGroupIds] = useState<string[]>(assignment?.groupIds ?? []);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  async function handleSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    setProblem(null);
    setErrors({});
    if (!due) {
      setErrors({ dueAt: "Choose a due date and time." });
      return;
    }
    setBusy(true);
    const body = {
      title,
      description,
      dueAt: new Date(due).toISOString(),
      oneDriveUrl,
      submissionType,
      targetType,
      groupIds: targetType === "SELECTED_GROUPS" ? groupIds : [],
    };
    try {
      const saved = assignment
        ? await api.patch<{ assignment: Assignment }>(`/assignments/${assignment.id}`, body)
        : await api.post<{ assignment: Assignment }>(`/courses/${courseId}/assignments`, body);
      void navigate(`/assignments/${saved.assignment.id}`);
    } catch (cause) {
      const fields = getFieldErrors(cause);
      setErrors(fields);
      setProblem(
        Object.keys(fields).length > 0 ? "Check the highlighted fields." : errorMessage(cause),
      );
      setBusy(false);
    }
  }

  const radio = <T extends string>(
    name: string,
    value: T,
    current: T,
    set: (next: T) => void,
    label: string,
  ) => (
    <label className="flex min-h-10 items-center gap-2">
      <input
        type="radio"
        name={name}
        checked={current === value}
        disabled={locked}
        onChange={() => set(value)}
      />
      {label}
    </label>
  );

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <Link
        to={assignment ? `/assignments/${assignment.id}` : `/courses/${courseId}`}
        className="font-semibold text-brand hover:underline"
      >
        ← Back
      </Link>
      <h1 className="font-serif text-3xl font-bold">
        {assignment ? "Edit assignment" : "New assignment"}
      </h1>
      <Panel>
        <form onSubmit={(event) => void handleSubmit(event)} noValidate className="space-y-5">
          {problem && <Alert>{problem}</Alert>}
          {locked && (
            <Alert tone="info">
              Someone has already submitted, so the submission type and audience are fixed.
            </Alert>
          )}
          <FormField
            label="Title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            error={errors.title}
          />
          <label className="block text-sm font-semibold">
            Description
            <textarea
              rows={6}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              aria-invalid={errors.description ? true : undefined}
              className={`${controlClass(errors.description)} mt-1 text-base font-normal`}
            />
            {errors.description && (
              <span role="alert" className="font-normal text-over">
                {errors.description}
              </span>
            )}
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              label="Due date and time"
              type="datetime-local"
              value={due}
              onChange={(event) => setDue(event.target.value)}
              error={errors.dueAt}
            />
            <FormField
              label="OneDrive link"
              type="url"
              placeholder="https://"
              value={oneDriveUrl}
              onChange={(event) => setUrl(event.target.value)}
              error={errors.oneDriveUrl}
            />
          </div>
          <fieldset>
            <legend className="text-sm font-semibold">Submission type</legend>
            {radio("type", "INDIVIDUAL", submissionType, setType, "Individual, each student")}
            {radio("type", "GROUP", submissionType, setType, "Group, acknowledged by the leader")}
          </fieldset>
          <fieldset>
            <legend className="text-sm font-semibold">Audience</legend>
            {radio("target", "ALL_STUDENTS", targetType, setTarget, "Everyone in the course")}
            {radio("target", "SELECTED_GROUPS", targetType, setTarget, "Selected groups only")}
            {targetType === "SELECTED_GROUPS" && (
              <div className="ml-6 animate-rise border-l-2 border-line pl-3">
                {groups.length === 0 && (
                  <p className="text-muted">This course has no groups yet.</p>
                )}
                {groups.map((group) => (
                  <label key={group.id} className="flex min-h-10 items-center gap-2">
                    <input
                      type="checkbox"
                      disabled={locked}
                      checked={groupIds.includes(group.id)}
                      onChange={(event) =>
                        setGroupIds((current) =>
                          event.target.checked
                            ? [...current, group.id]
                            : current.filter((id) => id !== group.id),
                        )
                      }
                    />
                    {group.name}
                  </label>
                ))}
              </div>
            )}
            {errors.groupIds && (
              <p role="alert" className="text-sm text-over">
                {errors.groupIds}
              </p>
            )}
          </fieldset>
          <Button type="submit" busy={busy}>
            {assignment ? "Save changes" : "Publish assignment"}
          </Button>
        </form>
      </Panel>
    </div>
  );
}
