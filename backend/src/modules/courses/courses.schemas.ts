import { z } from "zod";

export const courseInputSchema = z.strictObject({
  code: z
    .string()
    .trim()
    .min(2, "Course code must be at least 2 characters")
    .max(20, "Course code must be at most 20 characters")
    .transform((value) => value.toUpperCase()),
  title: z.string().trim().min(3, "Title must be at least 3 characters").max(120),
  description: z.string().trim().max(2000).default(""),
});

export const joinCourseSchema = z.strictObject({
  joinCode: z
    .string()
    .trim()
    .min(6, "Enter the code your professor shared")
    .max(12)
    .transform((value) => value.toUpperCase()),
});

export const addStudentSchema = z.strictObject({
  identifier: z.string().trim().min(1, "Enter an email or student ID").max(254),
});

export const courseIdParamsSchema = z.strictObject({ courseId: z.string().uuid() });

export type CourseInput = z.output<typeof courseInputSchema>;
