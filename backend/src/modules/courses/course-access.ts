import { prisma } from "../../lib/prisma.js";
import type { AuthUser } from "../../types/auth.js";
import { AppError } from "../../utils/app-error.js";

// "Not yours" and "does not exist" give the same answer, so IDs cannot be probed.
export const courseNotFound = () =>
  new AppError(404, "COURSE_NOT_FOUND", "The course could not be found.");

/** Courses this user may see: enrolled for students, owned for professors, all for admins. */
export function visibleCoursesFilter(user: AuthUser) {
  if (user.role === "ADMIN") return {};
  if (user.role === "PROFESSOR") return { professorId: user.id };
  return { enrollments: { some: { studentId: user.id } } };
}

/** The course's owner or an administrator. */
export async function assertCourseStaff(user: AuthUser, courseId: string): Promise<void> {
  if (user.role === "STUDENT") {
    throw new AppError(403, "FORBIDDEN", "You do not have permission to do that.");
  }
  const course = await prisma.course.findFirst({
    where: { id: courseId, ...visibleCoursesFilter(user) },
    select: { id: true },
  });
  if (!course) throw courseNotFound();
}

export async function assertEnrolled(studentId: string, courseId: string): Promise<void> {
  const enrollment = await prisma.courseEnrollment.findUnique({
    where: { courseId_studentId: { courseId, studentId } },
    select: { courseId: true },
  });
  if (!enrollment) throw courseNotFound();
}
