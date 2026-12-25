import { useState, type SyntheticEvent } from "react";
import { Link, useSearchParams } from "react-router";
import { Button } from "../../components/Button";
import { buttonClass } from "../../components/buttonClass";
import { FormField } from "../../components/FormField";
import { Tabs } from "../../components/Tabs";
import { Alert, EmptyState, Loading, Panel, ProgressBar, TypeTag } from "../../components/ui";
import { api } from "../../lib/api";
import { formatDate, plural } from "../../lib/format";
import type { Assignment, Course, Group, Person, Summary } from "../../lib/types";
import { errorMessage, useResource } from "../../lib/useResource";

export function StaffCourse({ course, onChange }: { course: Course; onChange: () => void }) {
  const [params] = useSearchParams();
  const requested = params.get("tab");
  const tab = requested === "students" || requested === "groups" ? requested : "assignments";

  return (
    <>
      <JoinCode code={course.joinCode ?? ""} />
      <Tabs
        active={tab}
        tabs={[
          { id: "assignments", label: "Assignments" },
          { id: "students", label: `Students (${course.studentCount})` },
          { id: "groups", label: "Groups" },
        ]}
      />
      {tab === "assignments" && <Assignments courseId={course.id} />}
      {tab === "students" && <Students courseId={course.id} onChange={onChange} />}
      {tab === "groups" && <Groups courseId={course.id} />}
    </>
  );
}

function JoinCode({ code }: { code: string }) {
  const [message, setMessage] = useState("Copy code");
  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setMessage("Copied");
    } catch {
      setMessage("Select the code to copy it");
    }
  }
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-lg border border-dashed border-brand bg-brand-soft px-4 py-3">
      <p>
        Students join with <strong className="ml-1 text-xl tracking-widest">{code}</strong>
      </p>
      <Button variant="secondary" onClick={() => void copy()}>
        {message}
      </Button>
    </div>
  );
}

function Assignments({ courseId }: { courseId: string }) {
  const { data, error } = useResource<{
    assignments: Array<Assignment & { summary: Summary }>;
  }>(`/courses/${courseId}/assignments`);

  if (error) return <Alert>{error}</Alert>;
  if (!data) return <Loading label="Loading assignments" />;

  return (
    <div className="space-y-4">
      <Link to={`/courses/${courseId}/assignments/new`} className={buttonClass()}>
        New assignment
      </Link>
      {data.assignments.length === 0 && (
        <EmptyState title="No assignments yet">Create the first one for this course.</EmptyState>
      )}
      <ul className="space-y-3">
        {data.assignments.map((assignment) => (
          <li key={assignment.id}>
            <Link
              to={`/assignments/${assignment.id}`}
              className="grid gap-3 rounded-lg border border-line bg-white p-4 hover:border-brand sm:grid-cols-[1fr_16rem] sm:items-center"
            >
              <div className="min-w-0">
                <h2 className="font-serif text-lg font-semibold break-words">{assignment.title}</h2>
                <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted">
                  <TypeTag type={assignment.submissionType} />
                  Due {formatDate(assignment.dueAt)}
                </p>
              </div>
              <div>
                <p className="mb-2 text-sm">
                  {assignment.summary.submitted} of {assignment.summary.total} submitted
                </p>
                <ProgressBar
                  value={assignment.summary.completionPercentage}
                  label={`${assignment.title} progress`}
                />
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Students({ courseId, onChange }: { courseId: string; onChange: () => void }) {
  const path = `/courses/${courseId}/students`;
  const { data, error, reload } = useResource<{ students: Person[] }>(path);
  const [identifier, setIdentifier] = useState("");
  const [filter, setFilter] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function add(event: SyntheticEvent) {
    event.preventDefault();
    setBusy(true);
    setProblem(null);
    setNotice(null);
    try {
      const result = await api.post<{ student: Person }>(path, { identifier });
      setNotice(`${result.student.name} was added to the course.`);
      setIdentifier("");
      reload();
      onChange();
    } catch (cause) {
      setProblem(errorMessage(cause));
    }
    setBusy(false);
  }

  if (error) return <Alert>{error}</Alert>;
  if (!data) return <Loading label="Loading students" />;

  const term = filter.trim().toLowerCase();
  const shown = data.students.filter((student) =>
    `${student.name} ${student.email} ${student.studentId ?? ""}`.toLowerCase().includes(term),
  );

  return (
    <div className="space-y-4">
      <form onSubmit={(event) => void add(event)} className="flex flex-wrap items-end gap-3">
        <div className="min-w-60 flex-1">
          <FormField
            label="Add a registered student by email or student ID"
            value={identifier}
            onChange={(event) => setIdentifier(event.target.value)}
          />
        </div>
        <Button type="submit" busy={busy} disabled={!identifier.trim()}>
          Add student
        </Button>
      </form>
      {problem && <Alert>{problem}</Alert>}
      {notice && <Alert tone="success">{notice}</Alert>}

      {data.students.length === 0 ? (
        <EmptyState title="No students yet">Share the join code above.</EmptyState>
      ) : (
        <Panel>
          <FormField
            label="Filter this list"
            type="search"
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
          />
          {shown.length === 0 && <p className="mt-3 text-muted">No students match.</p>}
          <ul className="mt-3 divide-y divide-line">
            {shown.map((student) => (
              <li key={student.id} className="grid gap-1 py-3 sm:grid-cols-3">
                <span className="font-semibold">{student.name}</span>
                <span className="text-muted">{student.studentId}</span>
                <span className="break-all text-muted">{student.email}</span>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </div>
  );
}

function Groups({ courseId }: { courseId: string }) {
  const { data, error } = useResource<{ groups: Group[] }>(`/courses/${courseId}/groups`);

  if (error) return <Alert>{error}</Alert>;
  if (!data) return <Loading label="Loading groups" />;
  if (data.groups.length === 0) {
    return <EmptyState title="No groups yet">Students create groups inside the course.</EmptyState>;
  }

  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {data.groups.map((group) => (
        <li key={group.id} className="rounded-lg border border-line bg-white p-4">
          <h2 className="font-serif text-lg font-semibold break-words">{group.name}</h2>
          <p className="text-sm text-muted">{plural(group.members.length, "member")}</p>
          <ul className="mt-2 space-y-1">
            {group.members.map(({ student }) => (
              <li key={student.id}>
                {student.name}
                {student.id === group.leaderId && <span className="text-muted">, leader</span>}
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );
}
