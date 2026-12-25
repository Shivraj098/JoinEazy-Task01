import { useState, type SyntheticEvent } from "react";
import { Button } from "../../components/Button";
import { FormField } from "../../components/FormField";
import { Alert, EmptyState, Loading, Panel } from "../../components/ui";
import { api } from "../../lib/api";
import type { Group, Person } from "../../lib/types";
import { errorMessage, useResource } from "../../lib/useResource";

export function GroupPanel({ courseId, userId }: { courseId: string; userId: string }) {
  const base = `/courses/${courseId}/group`;
  const { data, error, reload } = useResource<{ group: Group | null }>(base);
  const [name, setName] = useState("");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Person[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  /** Runs one action at a time and reports its failure. */
  async function run(key: string, action: () => Promise<void>) {
    setBusy(key);
    setProblem(null);
    setNotice(null);
    try {
      await action();
    } catch (cause) {
      setProblem(errorMessage(cause));
    } finally {
      setBusy(null);
    }
  }

  const create = (event: SyntheticEvent) => {
    event.preventDefault();
    void run("create", async () => {
      await api.post(base, { name });
      reload();
    });
  };

  const search = (event: SyntheticEvent) => {
    event.preventDefault();
    void run("search", async () => {
      const found = await api.get<{ students: Person[] }>(
        `${base}/candidates?q=${encodeURIComponent(query.trim())}`,
      );
      setResults(found.students);
    });
  };

  const add = (person: Person) =>
    void run(person.id, async () => {
      await api.post(`${base}/members`, { identifier: person.email });
      setResults((current) => current?.filter((item) => item.id !== person.id) ?? null);
      setNotice(`${person.name} joined your group.`);
      reload();
    });

  if (error) return <Alert>{error}</Alert>;
  if (!data) return <Loading label="Loading your group" />;
  const { group } = data;

  if (!group) {
    return (
      <div className="space-y-4">
        <EmptyState title="You are not in a group for this course">
          Create one and you become its leader. Or ask a classmate who leads a group to add you.
        </EmptyState>
        {problem && <Alert>{problem}</Alert>}
        <form onSubmit={create} className="flex flex-wrap items-end gap-3">
          <FormField
            label="Group name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={60}
          />
          <Button type="submit" busy={busy === "create"} disabled={name.trim().length < 2}>
            Create group
          </Button>
        </form>
      </div>
    );
  }

  const isLeader = group.leaderId === userId;

  return (
    <div className="space-y-4">
      {problem && <Alert>{problem}</Alert>}
      {notice && <Alert tone="success">{notice}</Alert>}
      <Panel>
        <h2 className="font-serif text-xl font-semibold">{group.name}</h2>
        <ul className="mt-3 divide-y divide-line">
          {group.members.map(({ student }) => (
            <li key={student.id} className="flex flex-wrap justify-between gap-2 py-3">
              <div className="min-w-0">
                <p className="font-semibold">
                  {student.name}
                  {student.id === userId && " (you)"}
                </p>
                <p className="text-sm break-all text-muted">
                  {student.studentId} · {student.email}
                </p>
              </div>
              {student.id === group.leaderId && (
                <span className="self-center rounded bg-brand-soft px-2 py-0.5 text-sm font-semibold text-brand-dark">
                  Leader
                </span>
              )}
            </li>
          ))}
        </ul>
      </Panel>

      {isLeader && (
        <Panel>
          <h2 className="font-serif text-xl font-semibold">Add a member</h2>
          <form onSubmit={search} className="mt-3 flex flex-wrap items-end gap-3">
            <div className="min-w-60 flex-1">
              <FormField
                label="Search classmates by name, email or student ID"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </div>
            <Button type="submit" busy={busy === "search"} disabled={query.trim().length < 2}>
              Search
            </Button>
          </form>
          {results?.length === 0 && (
            <p className="mt-3 text-muted">
              No matches. Classmates must have joined this course and not be in a group.
            </p>
          )}
          <ul className="mt-3 divide-y divide-line">
            {results?.map((person) => (
              <li
                key={person.id}
                className="flex flex-wrap items-center justify-between gap-2 py-3"
              >
                <div className="min-w-0">
                  <p className="font-semibold">{person.name}</p>
                  <p className="text-sm break-all text-muted">{person.studentId}</p>
                </div>
                <Button variant="secondary" busy={busy === person.id} onClick={() => add(person)}>
                  Add to group
                </Button>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </div>
  );
}
