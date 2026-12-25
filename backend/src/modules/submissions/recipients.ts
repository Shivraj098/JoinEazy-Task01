import { deriveStatus, type SubmissionStatus } from "./status.js";

export interface Person {
  id: string;
  name: string;
  email: string;
  studentId: string | null;
}

export interface CourseGroup {
  id: string;
  name: string;
  leaderId: string;
  members: Person[];
}

export interface AssignmentFacts {
  dueAt: Date;
  submissionType: "INDIVIDUAL" | "GROUP";
  targetType: "ALL_STUDENTS" | "SELECTED_GROUPS";
  targetGroupIds: string[];
  submissions: Array<{
    studentId: string | null;
    groupId: string | null;
    acknowledgedAt: Date;
    acknowledgedBy: { id: string; name: string };
  }>;
}

export interface Recipient {
  id: string;
  name: string;
  status: SubmissionStatus;
  acknowledgedAt: Date | null;
  acknowledgedBy: { id: string; name: string } | null;
  /** A group's members, or the single student for individual work. */
  members: Person[];
}

export function targetedGroups(assignment: AssignmentFacts, groups: CourseGroup[]): CourseGroup[] {
  if (assignment.targetType === "ALL_STUDENTS") return groups;
  const targets = new Set(assignment.targetGroupIds);
  return groups.filter((group) => targets.has(group.id));
}

/**
 * Who owes this assignment, and where each of them stands. Individual work has one
 * row per student; group work has one row per group. Student views, monitoring and
 * analytics all go through here, so their numbers agree.
 */
export function buildRecipients(
  assignment: AssignmentFacts,
  students: Person[],
  groups: CourseGroup[],
  now: Date = new Date(),
): Recipient[] {
  const forGroups = assignment.submissionType === "GROUP";
  const byRecipient = new Map(
    assignment.submissions.map((item) => [forGroups ? item.groupId : item.studentId, item]),
  );
  const row = (id: string, name: string, members: Person[]): Recipient => {
    const submission = byRecipient.get(id);
    const acknowledgedAt = submission?.acknowledgedAt ?? null;
    return {
      id,
      name,
      members,
      status: deriveStatus(acknowledgedAt, assignment.dueAt, now),
      acknowledgedAt,
      acknowledgedBy: submission?.acknowledgedBy ?? null,
    };
  };

  const targeted = targetedGroups(assignment, groups);
  if (forGroups) return targeted.map((group) => row(group.id, group.name, group.members));

  let audience = students;
  if (assignment.targetType === "SELECTED_GROUPS") {
    const ids = new Set(targeted.flatMap((group) => group.members.map((member) => member.id)));
    audience = students.filter((student) => ids.has(student.id));
  }
  return audience.map((student) => row(student.id, student.name, [student]));
}
