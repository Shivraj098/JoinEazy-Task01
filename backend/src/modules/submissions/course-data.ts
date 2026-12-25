import { prisma } from "../../lib/prisma.js";
import type { AssignmentFacts, CourseGroup, Person } from "./recipients.js";

const person = { id: true, name: true, email: true, studentId: true } as const;

export const factsSelect = {
  id: true,
  courseId: true,
  title: true,
  description: true,
  dueAt: true,
  oneDriveUrl: true,
  submissionType: true,
  targetType: true,
  createdAt: true,
  groups: { select: { groupId: true } },
  submissions: {
    select: {
      studentId: true,
      groupId: true,
      acknowledgedAt: true,
      acknowledgedBy: { select: { id: true, name: true } },
    },
  },
} as const;

interface StoredAssignment {
  dueAt: Date;
  submissionType: "INDIVIDUAL" | "GROUP";
  targetType: "ALL_STUDENTS" | "SELECTED_GROUPS";
  groups: Array<{ groupId: string }>;
  submissions: AssignmentFacts["submissions"];
}

export function toFacts(assignment: StoredAssignment): AssignmentFacts {
  return { ...assignment, targetGroupIds: assignment.groups.map((entry) => entry.groupId) };
}

export interface CourseRoster {
  students: Person[];
  groups: CourseGroup[];
}

/** Loads the rosters of several courses in two queries. */
export async function loadRosters(courseIds: string[]): Promise<Map<string, CourseRoster>> {
  const rosters = new Map<string, CourseRoster>(
    courseIds.map((id) => [id, { students: [], groups: [] }]),
  );
  if (courseIds.length === 0) return rosters;

  const [enrollments, groups] = await Promise.all([
    prisma.courseEnrollment.findMany({
      where: { courseId: { in: courseIds } },
      orderBy: { student: { name: "asc" } },
      select: { courseId: true, student: { select: person } },
    }),
    prisma.group.findMany({
      where: { courseId: { in: courseIds } },
      orderBy: [{ name: "asc" }, { createdAt: "asc" }],
      select: {
        id: true,
        name: true,
        courseId: true,
        leaderId: true,
        members: { orderBy: { joinedAt: "asc" }, select: { student: { select: person } } },
      },
    }),
  ]);

  for (const { courseId, student } of enrollments) rosters.get(courseId)?.students.push(student);
  for (const { courseId, members, ...group } of groups) {
    rosters
      .get(courseId)
      ?.groups.push({ ...group, members: members.map((entry) => entry.student) });
  }
  return rosters;
}
