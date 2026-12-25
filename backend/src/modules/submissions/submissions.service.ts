import { prisma } from "../../lib/prisma.js";
import { AppError } from "../../utils/app-error.js";
import { isPrismaCode } from "../../utils/prisma-errors.js";
import { assignmentNotFound } from "../assignments/assignment-errors.js";

const submissionSelect = {
  id: true,
  assignmentId: true,
  studentId: true,
  groupId: true,
  acknowledgedAt: true,
  acknowledgedBy: { select: { id: true, name: true } },
} as const;

/**
 * Records that the work was submitted. For group work only the leader may call
 * this, and the single record applies to every member. Repeating it is harmless.
 */
export async function acknowledgeSubmission(assignmentId: string, userId: string) {
  const attempt = () =>
    prisma.$transaction(
      async (tx) => {
        const assignment = await tx.assignment.findFirst({
          where: { id: assignmentId, course: { enrollments: { some: { studentId: userId } } } },
          select: {
            courseId: true,
            submissionType: true,
            targetType: true,
            groups: { select: { groupId: true } },
          },
        });
        if (!assignment) throw assignmentNotFound();

        const membership = await tx.groupMembership.findUnique({
          where: {
            courseId_studentId: { courseId: assignment.courseId, studentId: userId },
          },
          select: { group: { select: { id: true, leaderId: true } } },
        });
        const group = membership?.group ?? null;

        if (
          assignment.targetType === "SELECTED_GROUPS" &&
          !assignment.groups.some((entry) => entry.groupId === group?.id)
        ) {
          throw assignmentNotFound();
        }

        let recipient: { studentId: string } | { groupId: string };
        if (assignment.submissionType === "GROUP") {
          if (!group) {
            throw new AppError(
              409,
              "GROUP_REQUIRED",
              "Create or join a group in this course first.",
            );
          }
          if (group.leaderId !== userId) {
            throw new AppError(
              403,
              "GROUP_LEADER_REQUIRED",
              "Only your group leader can acknowledge this submission.",
            );
          }
          recipient = { groupId: group.id };
        } else {
          recipient = { studentId: userId };
        }

        const existing = await tx.assignmentSubmission.findFirst({
          where: { assignmentId, ...recipient },
          select: submissionSelect,
        });
        if (existing) return { submission: existing, alreadyAcknowledged: true };

        const submission = await tx.assignmentSubmission.create({
          data: { assignmentId, acknowledgedById: userId, ...recipient },
          select: submissionSelect,
        });
        return { submission, alreadyAcknowledged: false };
      },
      { isolationLevel: "Serializable" },
    );

  const isRace = (error: unknown) => isPrismaCode(error, "P2002") || isPrismaCode(error, "P2034");

  try {
    return await attempt();
  } catch (error) {
    if (!isRace(error)) throw error;
  }
  // A concurrent request won. Running again finds its record.
  try {
    return await attempt();
  } catch (error) {
    if (!isRace(error)) throw error;
    throw new AppError(409, "ACKNOWLEDGE_RETRY", "Please try again.");
  }
}
