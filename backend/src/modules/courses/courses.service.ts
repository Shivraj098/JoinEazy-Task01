import { prisma } from "../../lib/prisma.js";
import type { AuthUser } from "../../types/auth.js";
import { AppError } from "../../utils/app-error.js";
import { normalizeEmail, normalizeStudentId } from "../../utils/normalize.js";
import { isPrismaCode } from "../../utils/prisma-errors.js";
import { courseNotFound, visibleCoursesFilter } from "./course-access.js";
import type { CourseInput } from "./courses.schemas.js";
import { generateJoinCode } from "./join-code.js";

const courseSelect = {
  id: true,
  code: true,
  title: true,
  description: true,
  joinCode: true,
  createdAt: true,
  professor: { select: { id: true, name: true } },
  _count: { select: { enrollments: true } },
} as const;

interface CourseRecord {
  id: string;
  code: string;
  title: string;
  description: string;
  joinCode: string;
  createdAt: Date;
  professor: { id: string; name: string };
  _count: { enrollments: number };
}

/** The join code is only ever included for course staff. */
function toCourseView({ joinCode, _count, ...course }: CourseRecord, user: AuthUser) {
  return {
    ...course,
    studentCount: _count.enrollments,
    ...(user.role === "STUDENT" ? {} : { joinCode }),
  };
}

function duplicateCode() {
  const message = "You already have a course with this code.";
  return new AppError(409, "COURSE_CODE_TAKEN", message, {
    formErrors: [],
    fieldErrors: { code: [message] },
  });
}

export async function listCourses(user: AuthUser) {
  const courses = await prisma.course.findMany({
    where: visibleCoursesFilter(user),
    orderBy: [{ code: "asc" }, { createdAt: "asc" }],
    select: courseSelect,
  });
  return courses.map((course) => toCourseView(course, user));
}

export async function getCourse(user: AuthUser, courseId: string) {
  const course = await prisma.course.findFirst({
    where: { id: courseId, ...visibleCoursesFilter(user) },
    select: courseSelect,
  });
  if (!course) throw courseNotFound();
  return toCourseView(course, user);
}

export async function createCourse(user: AuthUser, input: CourseInput) {
  // A join code collision is very unlikely; retry rather than surface it.
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const course = await prisma.course.create({
        data: { ...input, joinCode: generateJoinCode(), professorId: user.id },
        select: courseSelect,
      });
      return toCourseView(course, user);
    } catch (error) {
      if (!isPrismaCode(error, "P2002")) throw error;
      const sameCode = await prisma.course.findFirst({
        where: { professorId: user.id, code: input.code },
        select: { id: true },
      });
      if (sameCode) throw duplicateCode();
    }
  }
  throw new AppError(503, "JOIN_CODE_UNAVAILABLE", "Could not create the course. Try again.");
}

/** The caller must already have passed assertCourseStaff. */
export async function updateCourse(user: AuthUser, courseId: string, input: CourseInput) {
  try {
    const course = await prisma.course.update({
      where: { id: courseId },
      data: input,
      select: courseSelect,
    });
    return toCourseView(course, user);
  } catch (error) {
    if (isPrismaCode(error, "P2002")) throw duplicateCode();
    throw error;
  }
}

function alreadyEnrolled(message: string) {
  return new AppError(409, "ALREADY_ENROLLED", message);
}

export async function joinCourse(user: AuthUser, joinCode: string) {
  const course = await prisma.course.findUnique({ where: { joinCode }, select: { id: true } });
  if (!course) {
    const message = "No course matches that code.";
    throw new AppError(404, "INVALID_JOIN_CODE", message, {
      formErrors: [],
      fieldErrors: { joinCode: [message] },
    });
  }
  try {
    await prisma.courseEnrollment.create({ data: { courseId: course.id, studentId: user.id } });
  } catch (error) {
    if (isPrismaCode(error, "P2002")) throw alreadyEnrolled("You are already in this course.");
    throw error;
  }
  return getCourse(user, course.id);
}

/** The caller must already have passed assertCourseStaff. */
export async function listRoster(courseId: string) {
  const enrollments = await prisma.courseEnrollment.findMany({
    where: { courseId },
    orderBy: { student: { name: "asc" } },
    select: {
      enrolledAt: true,
      student: { select: { id: true, name: true, email: true, studentId: true } },
    },
  });
  return enrollments.map(({ enrolledAt, student }) => ({ ...student, enrolledAt }));
}

/** Adds one student by exact email or student ID. There is deliberately no search. */
export async function addStudentToCourse(courseId: string, identifier: string) {
  const where = identifier.includes("@")
    ? { email: normalizeEmail(identifier) }
    : { studentId: normalizeStudentId(identifier) };

  const student = await prisma.user.findUnique({
    where,
    select: { id: true, name: true, email: true, studentId: true, role: true },
  });
  if (!student || student.role !== "STUDENT") {
    throw new AppError(404, "STUDENT_NOT_FOUND", "No registered student matches that email or ID.");
  }

  try {
    const { enrolledAt } = await prisma.courseEnrollment.create({
      data: { courseId, studentId: student.id },
      select: { enrolledAt: true },
    });
    const { id, name, email, studentId } = student;
    return { id, name, email, studentId, enrolledAt };
  } catch (error) {
    if (isPrismaCode(error, "P2002")) throw alreadyEnrolled("This student is already enrolled.");
    throw error;
  }
}
