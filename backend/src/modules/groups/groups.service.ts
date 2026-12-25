import { prisma } from "../../lib/prisma.js";
import type { AuthUser } from "../../types/auth.js";
import { AppError } from "../../utils/app-error.js";
import { normalizeEmail, normalizeStudentId } from "../../utils/normalize.js";
import { isPrismaCode } from "../../utils/prisma-errors.js";
import type { AddGroupMemberInput, CreateGroupInput } from "./groups.schemas.js";

const studentFields = { id: true, name: true, email: true, studentId: true } as const;

const groupSelect = {
  id: true,
  name: true,
  courseId: true,
  leaderId: true,
  members: {
    orderBy: { joinedAt: "asc" as const },
    select: { joinedAt: true, student: { select: studentFields } },
  },
};

const isConflict = (error: unknown) => isPrismaCode(error, "P2002") || isPrismaCode(error, "P2034");

/** The routes check enrollment before any of these run. */
export async function getStudentGroup(courseId: string, studentId: string) {
  return prisma.group.findFirst({
    where: { courseId, members: { some: { studentId } } },
    select: groupSelect,
  });
}

export async function listCourseGroups(courseId: string) {
  return prisma.group.findMany({
    where: { courseId },
    orderBy: [{ name: "asc" }, { createdAt: "asc" }],
    select: groupSelect,
  });
}

export async function createStudentGroup(
  courseId: string,
  user: AuthUser,
  input: CreateGroupInput,
) {
  const alreadyInGroup = () =>
    new AppError(409, "ALREADY_IN_GROUP", "You already belong to a group in this course.");

  try {
    return await prisma.$transaction(
      async (tx) => {
        const membership = await tx.groupMembership.findUnique({
          where: { courseId_studentId: { courseId, studentId: user.id } },
          select: { id: true },
        });
        if (membership) throw alreadyInGroup();

        const group = await tx.group.create({
          data: { name: input.name, courseId, leaderId: user.id },
          select: { id: true },
        });
        await tx.groupMembership.create({
          data: { groupId: group.id, courseId, studentId: user.id },
        });
        return tx.group.findUniqueOrThrow({ where: { id: group.id }, select: groupSelect });
      },
      { isolationLevel: "Serializable" },
    );
  } catch (error) {
    if (isConflict(error)) throw alreadyInGroup();
    throw error;
  }
}

function leaderRequired() {
  return new AppError(403, "GROUP_LEADER_REQUIRED", "Only the group leader can add members.");
}

/** Searches classmates in this course who are not yet in a group. */
export async function searchGroupCandidates(courseId: string, userId: string, query: string) {
  const ledGroup = await prisma.group.findFirst({
    where: { courseId, leaderId: userId },
    select: { id: true },
  });
  if (!ledGroup) throw leaderRequired();

  const term = query.trim();
  return prisma.user.findMany({
    where: {
      role: "STUDENT",
      id: { not: userId },
      enrollments: { some: { courseId } },
      memberships: { none: { courseId } },
      OR: [
        { name: { contains: term, mode: "insensitive" } },
        { email: { contains: normalizeEmail(term), mode: "insensitive" } },
        { studentId: { contains: normalizeStudentId(term), mode: "insensitive" } },
      ],
    },
    select: studentFields,
    orderBy: [{ name: "asc" }, { email: "asc" }],
    take: 10,
  });
}

export async function addGroupMember(courseId: string, user: AuthUser, input: AddGroupMemberInput) {
  const identifier = input.identifier.trim();
  const lookup = identifier.includes("@")
    ? { email: normalizeEmail(identifier) }
    : { studentId: normalizeStudentId(identifier) };
  const taken = () =>
    new AppError(409, "STUDENT_ALREADY_IN_GROUP", "This student already belongs to a group.");

  try {
    return await prisma.$transaction(
      async (tx) => {
        const group = await tx.group.findFirst({
          where: { courseId, leaderId: user.id },
          select: { id: true },
        });
        if (!group) throw leaderRequired();

        const student = await tx.user.findFirst({
          where: { ...lookup, role: "STUDENT", enrollments: { some: { courseId } } },
          select: { id: true },
        });
        if (!student) {
          throw new AppError(
            404,
            "STUDENT_NOT_FOUND",
            "No student in this course matches that email or ID.",
          );
        }

        const membership = await tx.groupMembership.findUnique({
          where: { courseId_studentId: { courseId, studentId: student.id } },
          select: { id: true },
        });
        if (membership) throw taken();

        await tx.groupMembership.create({
          data: { groupId: group.id, courseId, studentId: student.id },
        });
        return tx.group.findUniqueOrThrow({ where: { id: group.id }, select: groupSelect });
      },
      { isolationLevel: "Serializable" },
    );
  } catch (error) {
    if (isConflict(error)) throw taken();
    throw error;
  }
}
