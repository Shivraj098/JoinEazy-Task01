import type { Prisma } from "../../generated/prisma/client.js";
import { prisma } from "../../lib/prisma.js";
import type { AuthUser } from "../../types/auth.js";
import { AppError } from "../../utils/app-error.js";
import { isPrismaCode } from "../../utils/prisma-errors.js";
import { assertCourseStaff, visibleCoursesFilter } from "../courses/course-access.js";
import {
  factsSelect,
  loadRosters,
  toFacts,
  type CourseRoster,
} from "../submissions/course-data.js";
import { buildRecipients, targetedGroups } from "../submissions/recipients.js";
import { deriveStatus, summarize, type SubmissionStatus } from "../submissions/status.js";
import { assignmentNotFound } from "./assignment-errors.js";
import type { AssignmentInput } from "./assignments.schemas.js";

type LoadedAssignment = Prisma.AssignmentGetPayload<{ select: typeof factsSelect }>;

const emptyRoster: CourseRoster = { students: [], groups: [] };

/** Drops the raw submission rows, which include other students' activity. */
function details(assignment: LoadedAssignment) {
  const { groups, submissions, ...rest } = assignment;
  void submissions;
  return { ...rest, groupIds: groups.map((entry) => entry.groupId) };
}

/** What one student sees: their own state, or their group's. Null if not targeted. */
function studentState(assignment: LoadedAssignment, roster: CourseRoster, userId: string) {
  const facts = toFacts(assignment);
  const group = roster.groups.find((item) => item.members.some((member) => member.id === userId));
  const targeted = targetedGroups(facts, roster.groups);
  if (facts.targetType === "SELECTED_GROUPS" && !targeted.some((item) => item.id === group?.id)) {
    return null;
  }

  const isGroupWork = facts.submissionType === "GROUP";
  const submission = facts.submissions.find((item) =>
    isGroupWork ? group !== undefined && item.groupId === group.id : item.studentId === userId,
  );
  const acknowledgedAt = submission?.acknowledgedAt ?? null;

  let blockedReason: "NO_GROUP" | "NOT_LEADER" | null = null;
  if (isGroupWork && !group) blockedReason = "NO_GROUP";
  else if (isGroupWork && group?.leaderId !== userId) blockedReason = "NOT_LEADER";

  return {
    status: deriveStatus(acknowledgedAt, facts.dueAt),
    acknowledgedAt,
    acknowledgedBy: submission?.acknowledgedBy ?? null,
    canAcknowledge: blockedReason === null && !submission,
    blockedReason,
    group: isGroupWork ? (group ?? null) : null,
  };
}

function staffSummary(assignment: LoadedAssignment, roster: CourseRoster) {
  return summarize(buildRecipients(toFacts(assignment), roster.students, roster.groups));
}

export async function listCourseAssignments(user: AuthUser, courseId: string) {
  const course = await prisma.course.findFirst({
    where: { id: courseId, ...visibleCoursesFilter(user) },
    select: { id: true },
  });
  if (!course) throw new AppError(404, "COURSE_NOT_FOUND", "The course could not be found.");

  const [assignments, rosters] = await Promise.all([
    prisma.assignment.findMany({
      where: { courseId },
      orderBy: [{ dueAt: "asc" }, { createdAt: "desc" }],
      select: factsSelect,
    }),
    loadRosters([courseId]),
  ]);
  const roster = rosters.get(courseId) ?? emptyRoster;

  if (user.role !== "STUDENT") {
    return assignments.map((assignment) => ({
      ...details(assignment),
      summary: staffSummary(assignment, roster),
    }));
  }
  return assignments.flatMap((assignment) => {
    const state = studentState(assignment, roster, user.id);
    return state ? [{ ...details(assignment), state }] : [];
  });
}

async function findVisible(user: AuthUser, assignmentId: string) {
  const assignment = await prisma.assignment.findFirst({
    where: { id: assignmentId, course: visibleCoursesFilter(user) },
    select: factsSelect,
  });
  if (!assignment) throw assignmentNotFound();
  const rosters = await loadRosters([assignment.courseId]);
  return { assignment, roster: rosters.get(assignment.courseId) ?? emptyRoster };
}

export async function getAssignment(user: AuthUser, assignmentId: string) {
  const { assignment, roster } = await findVisible(user, assignmentId);
  if (user.role !== "STUDENT") {
    return {
      assignment: details(assignment),
      summary: staffSummary(assignment, roster),
      // Audience and submission type are fixed once anyone has submitted.
      locked: assignment.submissions.length > 0,
    };
  }
  const state = studentState(assignment, roster, user.id);
  if (!state) throw assignmentNotFound();
  return { assignment: details(assignment), state };
}

/** Monitoring view for staff. The summary always covers every recipient. */
export async function getSubmissions(
  user: AuthUser,
  assignmentId: string,
  status?: SubmissionStatus,
) {
  const { assignment, roster } = await findVisible(user, assignmentId);
  const recipients = buildRecipients(toFacts(assignment), roster.students, roster.groups);
  const grouped = new Set(roster.groups.flatMap((group) => group.members.map((m) => m.id)));

  return {
    submissionType: assignment.submissionType,
    summary: summarize(recipients),
    recipients: status ? recipients.filter((item) => item.status === status) : recipients,
    // Students who cannot submit group work yet.
    studentsWithoutGroup:
      assignment.submissionType === "GROUP"
        ? roster.students.filter((student) => !grouped.has(student.id))
        : [],
  };
}

async function assertGroupsInCourse(
  db: Prisma.TransactionClient,
  courseId: string,
  groupIds: string[],
): Promise<void> {
  if (groupIds.length === 0) return;
  const count = await db.group.count({ where: { id: { in: groupIds }, courseId } });
  if (count !== groupIds.length) {
    throw new AppError(
      400,
      "INVALID_GROUP_SELECTION",
      "One or more selected groups are not part of this course.",
    );
  }
}

function fields(input: AssignmentInput) {
  return {
    title: input.title,
    description: input.description,
    dueAt: new Date(input.dueAt),
    oneDriveUrl: input.oneDriveUrl,
    submissionType: input.submissionType,
    targetType: input.targetType,
  };
}

const groupLinks = (groupIds: string[]) => groupIds.map((groupId) => ({ groupId }));

export async function createAssignment(user: AuthUser, courseId: string, input: AssignmentInput) {
  await assertCourseStaff(user, courseId);
  const created = await prisma.$transaction(async (tx) => {
    await assertGroupsInCourse(tx, courseId, input.groupIds);
    return tx.assignment.create({
      data: {
        ...fields(input),
        courseId,
        createdById: user.id,
        groups: { create: groupLinks(input.groupIds) },
      },
      select: factsSelect,
    });
  });
  return details(created);
}

export async function updateAssignment(
  user: AuthUser,
  assignmentId: string,
  input: AssignmentInput,
) {
  try {
    const updated = await prisma.$transaction(
      async (tx) => {
        const existing = await tx.assignment.findFirst({
          where: { id: assignmentId, course: visibleCoursesFilter(user) },
          select: {
            courseId: true,
            submissionType: true,
            targetType: true,
            groups: { select: { groupId: true } },
            _count: { select: { submissions: true } },
          },
        });
        if (!existing) throw assignmentNotFound();

        const current = existing.groups.map((entry) => entry.groupId).sort();
        const next = [...input.groupIds].sort();
        const audienceChanged =
          existing.submissionType !== input.submissionType ||
          existing.targetType !== input.targetType ||
          current.join() !== next.join();

        if (audienceChanged && existing._count.submissions > 0) {
          throw new AppError(
            409,
            "ASSIGNMENT_LOCKED",
            "Submission type and audience cannot change after a submission.",
          );
        }
        await assertGroupsInCourse(tx, existing.courseId, input.groupIds);

        return tx.assignment.update({
          where: { id: assignmentId },
          data: {
            ...fields(input),
            groups: { deleteMany: {}, create: groupLinks(input.groupIds) },
          },
          select: factsSelect,
        });
      },
      { isolationLevel: "Serializable" },
    );
    return details(updated);
  } catch (error) {
    if (isPrismaCode(error, "P2034")) {
      throw new AppError(409, "ASSIGNMENT_CHANGED_RETRY", "Refresh and try again.");
    }
    throw error;
  }
}
