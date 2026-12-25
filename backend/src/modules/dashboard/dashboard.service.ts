import { prisma } from "../../lib/prisma.js";
import type { AuthUser } from "../../types/auth.js";
import { visibleCoursesFilter } from "../courses/course-access.js";
import { factsSelect, loadRosters, toFacts } from "../submissions/course-data.js";
import { buildRecipients } from "../submissions/recipients.js";
import { deriveStatus, summarize, type SubmissionStatus } from "../submissions/status.js";

/**
 * One call for either dashboard. Staff get submission analytics across every
 * recipient; a student gets only the rows that are theirs.
 */
export async function getDashboard(user: AuthUser) {
  const isStudent = user.role === "STUDENT";
  const courses = await prisma.course.findMany({
    where: visibleCoursesFilter(user),
    orderBy: [{ code: "asc" }, { createdAt: "asc" }],
    select: {
      id: true,
      code: true,
      title: true,
      professor: { select: { id: true, name: true } },
      assignments: { orderBy: { dueAt: "asc" }, select: factsSelect },
    },
  });
  const rosters = await loadRosters(courses.map((course) => course.id));

  const allRows: Array<{ status: SubmissionStatus }> = [];
  const studentIds = new Set<string>();

  const cards = courses.map(({ assignments, ...course }) => {
    const roster = rosters.get(course.id) ?? { students: [], groups: [] };
    for (const student of roster.students) studentIds.add(student.id);

    let assignmentCount = 0;
    let nextDueAt: Date | null = null;
    const rows: Array<{ status: SubmissionStatus }> = [];
    for (const assignment of assignments) {
      let recipients = buildRecipients(toFacts(assignment), roster.students, roster.groups);
      let statuses: Array<{ status: SubmissionStatus }> = recipients;
      if (isStudent) {
        recipients = recipients.filter((row) => row.members.some((m) => m.id === user.id));
        statuses = recipients;
        if (recipients.length === 0) {
          // Whole-course group work is still owed by a student who has no group yet.
          const awaitingGroup =
            assignment.submissionType === "GROUP" &&
            assignment.targetType === "ALL_STUDENTS" &&
            !roster.groups.some((group) => group.members.some((m) => m.id === user.id));
          if (!awaitingGroup) continue;
          statuses = [{ status: deriveStatus(null, assignment.dueAt) }];
        }
      }
      assignmentCount += 1;
      rows.push(...statuses);
      const outstanding = statuses.some((row) => row.status === "PENDING");
      if (nextDueAt === null && outstanding) nextDueAt = assignment.dueAt;
    }
    allRows.push(...rows);

    return {
      ...course,
      studentCount: roster.students.length,
      assignmentCount,
      nextDueAt,
      summary: summarize(rows),
    };
  });

  return {
    totals: {
      courseCount: cards.length,
      assignmentCount: cards.reduce((sum, card) => sum + card.assignmentCount, 0),
      ...(isStudent ? {} : { studentCount: studentIds.size }),
      summary: summarize(allRows),
    },
    courses: cards,
  };
}
